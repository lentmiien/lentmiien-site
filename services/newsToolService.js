'use strict';

const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { randomInt, randomUUID } = require('node:crypto');
const { promisify } = require('node:util');
const execFile = promisify(require('node:child_process').execFile);
const sharp = require('sharp');
const logger = require('../utils/logger');
const { CHAT_TOOL_CAPABILITIES } = require('../utils/chatToolAuthorizationPolicy');
const { createHttpError, resolveAuthorizedToolPrincipal } = require('./toolExecutionPrincipalService');
const GptImageToolService = require('./gptImageToolService');
const { readPrivateImage, assertNoSymlinks } = require('./gptImageStorageService');
const TtsService = require('./ttsService');
const { mediaRoot, publishArticle } = require('./newsPublishing');

const englishOmniVoices = new Set(['omni_anny_en', 'omni_lennart_en', 'omni_popok_en']);
let publishing = false;

class PublicationError extends Error {}

function newsEncoder() {
  const configured = process.env.FFMPEG_PATH?.trim();
  if (configured) {
    if (!path.isAbsolute(configured)) throw new PublicationError('FFMPEG_PATH must be an absolute executable path.');
    return configured;
  }
  // Windows services do not inherit the interactive user's WinGet installation.
  if (process.platform === 'win32') {
    try {
      return require.resolve('@seankit/ffmpeg-win32-x64/bin/ffmpeg.exe');
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
    }
  }
  return 'ffmpeg';
}

function parsePublishDate(value = '') {
  if (typeof value === 'string' && value.length <= 10) {
    if (!value.trim()) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const date = new Date(value + 'T00:00:00Z');
      if (Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value) return date;
    }
  }
  throw createHttpError(400, 'Provide a valid publishDate (YYYY-MM-DD) or leave it blank.');
}

function parseArticle(args) {
  const limits = { title: 180, articleText: 6000, imagePrompt: 4000 };
  if (!args || typeof args !== 'object' || Array.isArray(args)
    || Object.keys(args).some(key => !['language', 'publishDate', ...Object.keys(limits)].includes(key))
    || !['en', 'ja'].includes(args.language)) {
    throw createHttpError(400, 'Provide title, articleText, imagePrompt, language (en or ja) and optionally publishDate.');
  }
  for (const [field, limit] of Object.entries(limits)) {
    const value = args[field];
    if (typeof value !== 'string' || value.length > limit || !value.trim() || !value.isWellFormed() || value.includes('\0')) {
      throw createHttpError(400, `Provide valid ${field} text up to ${limit} characters.`);
    }
  }
  const title = args.title.trim().replace(/\s+/g, ' ');
  const text = args.articleText.trim().replace(/\r\n?/g, '\n');
  const paragraphs = text.split(/\n[ \t]*\n+/).map(p => p.trim()).filter(Boolean);
  if (paragraphs.length > 100 || paragraphs.some(p => p.length > 5000)) {
    throw createHttpError(400, 'Use up to 100 paragraphs of at most 5000 characters each.');
  }
  const lead = paragraphs[0];
  const summary = lead.length <= 240 ? lead : lead.slice(0, 239).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + '…';
  return {
    title, text, paragraphs, summary, language: args.language, prompt: args.imagePrompt.trim(),
    publishedAt: parsePublishDate(args.publishDate),
  };
}

// Keep VOICEVOX query URLs short and prefer breaks between sentences.
function speechChunks(text) {
  const chunks = [];
  const characters = Array.from(text);
  while (characters.length > 700) {
    const boundary = characters.slice(0, 700).findLastIndex(c => /[。！？.!?\n]/.test(c));
    const space = characters.lastIndexOf(' ', 699);
    const end = boundary >= 519 ? boundary + 1 : space >= 519 ? space + 1 : 700;
    chunks.push(characters.splice(0, end).join(''));
  }
  chunks.push(characters.join(''));
  return chunks.filter(chunk => chunk.trim());
}

async function narrate({ title, text, language }, directory) {
  const encoder = newsEncoder();
  const tts = new TtsService({ warmCache: false });
  const { voices, lastError } = await tts.getVoices({ forceRefresh: true });
  const backends = language === 'en' ? ['wyoming_piper', 'piper'] : ['voicevox'];
  const matches = voices.filter(v => {
    if (englishOmniVoices.has(v.voiceId)) return language === 'en';
    return backends.includes(v.backend?.toLowerCase())
      && v.language?.toLowerCase().split(/[-_]/)[0] === language;
  });
  if (lastError) throw new PublicationError('Unable to refresh the narration voice list.');
  if (!matches.length) throw new PublicationError(`No matching narration voice is available for ${language}.`);
  const voice = matches[randomInt(matches.length)];
  const omniVoice = englishOmniVoices.has(voice.voiceId);
  const narrator = omniVoice ? 'OmniVoice' : language === 'ja' ? 'VOICEVOX' : 'Piper';
  const narration = `${title}\n\n${text}`;
  const chunks = omniVoice ? [narration] : speechChunks(narration);
  const inputs = [];
  for (const [index, chunk] of chunks.entries()) {
    const wav = await tts.synthesize({ text: chunk, voiceId: voice.voiceId, privateWav: true, omniVoice });
    const file = path.join(directory, `${index}.wav`);
    await fs.writeFile(file, wav);
    inputs.push('-f', 'wav', '-i', file);
  }
  const output = path.join(directory, 'article.mp3');
  await execFile(encoder, [
    '-nostdin', '-v', 'error', '-xerror', ...inputs,
    '-filter_complex', `concat=n=${chunks.length}:v=0:a=1`, '-map_metadata', '-1',
    '-c:a', 'libmp3lame', '-b:a', '96k', '-abort_on', 'empty_output', output,
  ], { timeout: 60_000, windowsHide: true }).catch(error => {
    if (error.code === 'ENOENT') throw new PublicationError('FFmpeg was not found. Check FFMPEG_PATH or the server service PATH.');
    if (error.code === 'EACCES' || error.code === 'EPERM') throw new PublicationError('The server account cannot execute FFmpeg.');
    throw new PublicationError('FFmpeg failed to encode the news narration as MP3.');
  });
  return {
    audio: await fs.readFile(output),
    credit: `${narrator}: ${voice.displayName || voice.voiceId}`.slice(0, 200),
    voiceId: voice.voiceId,
  };
}

async function illustrate(prompt, user) {
  const generation = await new GptImageToolService().execute({
    prompt, n: 1, size: '1536x1024', quality: 'high', background: 'opaque', output_format: 'png',
  }, { user }, 'gpt-image-2.5-flare');
  const original = await readPrivateImage(generation.images[0].fileName);
  const cover = sharp(original, { limitInputPixels: 4_000_000 });
  return {
    image: await cover.clone().webp({ quality: 88 }).toBuffer(),
    thumbnail: await cover.resize(640, 392).webp({ quality: 82 }).toBuffer(),
  };
}

async function cleanup(target, recursive = false) {
  try {
    await fs.rm(target, { force: true, recursive });
  } catch {
    logger.warning('Could not remove news publication files', { category: 'news', metadata: { recursive } });
  }
}

async function execute(args, context) {
  const user = await resolveAuthorizedToolPrincipal(context, CHAT_TOOL_CAPABILITIES.newsPublish);
  const article = parseArticle(args);
  if (publishing) throw createHttpError(429, 'Another article is being published. Try again shortly.');
  publishing = true;
  const slug = `news-${randomUUID()}`;
  const created = [];
  let directory;
  let stage = 'narration';
  try {
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'news-'));
    const { audio, credit, voiceId } = await narrate(article, directory);
    stage = 'illustration';
    const { image, thumbnail } = await illustrate(article.prompt, user);
    stage = 'authorization';
    await resolveAuthorizedToolPrincipal({ user }, CHAT_TOOL_CAPABILITIES.newsPublish);
    stage = 'media storage';
    await assertNoSymlinks(mediaRoot);
    const files = { image: slug + '.webp', thumbnail: slug + '-thumb.webp', audio: slug + '.mp3' };
    for (const [key, buffer] of Object.entries({ image, thumbnail, audio })) {
      const target = path.join(mediaRoot, files[key]);
      const handle = await fs.open(target, 'wx');
      created.push(target);
      try {
        await handle.writeFile(buffer);
      } finally {
        await handle.close();
      }
    }
    stage = 'database insert';
    const { title, paragraphs, summary, language } = article;
    const result = await publishArticle({
      slug, title, paragraphs, summary, publishedAt: article.publishedAt ?? new Date(), ...files,
      section: language === 'ja' ? 'ニュース' : 'News',
      imageAlt: language === 'ja' ? `「${title}」のイラスト` : `Illustration for ${title}`,
      narrationCredit: credit,
    });
    if (result.upsertedCount !== 1) throw new Error('News insert not confirmed');
    return { ok: true, slug, url: '/news/' + slug, title, language, voiceId };
  } catch (error) {
    await Promise.all(created.map(file => cleanup(file)));
    if (stage === 'authorization') throw error;
    if (stage === 'illustration' && error.code === 'GPT_IMAGE_STORAGE_UNAVAILABLE') {
      const message = 'GPT Image storage is unavailable. Check the server storage path and permissions.';
      logger.error(message, { category: 'news', metadata: { stage, slug, code: error.code, status: 503 } });
      throw createHttpError(503, message);
    }
    const message = error instanceof PublicationError ? error.message : `News publication failed during ${stage}.`;
    logger.error(message, { category: 'news', metadata: { stage, slug, status: Number(error.response?.status) || undefined } });
    throw createHttpError(502, message);
  } finally {
    if (directory) await cleanup(directory, true);
    publishing = false;
  }
}

module.exports = { execute };
