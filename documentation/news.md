# Publishing site news

The public feed at `/news` shows the rolling last 14 days, newest publication first. NEW means today or yesterday in UTC. Older articles remain at their original URLs and appear under their UTC publication month at `/news/archive?month=YYYY-MM`. Each article has a permanent address based on its slug. Site navigation includes News under Content & learning. Readers can pause the narration, seek, or press Play when their browser blocks autoplay.

Copy `content/news/emberwake-frontiers.json` for a new article. Choose a unique lowercase slug with hyphens. Supply a title, section, summary, ISO publication timestamp with timezone, and an ordered array of plain text paragraphs. Put the cover and a smaller thumbnail in `public/news-media/` and give their filenames in `image` and `thumbnail`. Add descriptive `imageAlt` text. Use WebP, JPEG or PNG. To include narration, set `audio` to an MP3 filename in the same directory. Omit that field for a text-only reading experience.

Deploy the media with the app and run the following from the repository root using the intended database configuration.

```sh
node scripts/publish-news.js content/news/your-story.json
```

The importer validates fields and checks the media before inserting the item into MongoDB's `news_items` collection. The slug is the primary key. Repeating an import preserves the stored article. Future-dated records become readable at their publication time. The app installs the bundled Emberwake story once per database. Back up the `news_seeds` receipt with the articles so a deletion survives restarts.

The feed, archive and article routes are fully public, read-only and display escaped text. Operators can import articles directly, and authorized users can publish through Tool Manager. Media files are public immediately when deployed, including media for scheduled articles. The HTML uses private, no-store caching because the shared navigation can contain account details.

## Creating articles in the browser

Open **Manage news → New article** at `/admin/news/new`. Choose a permanent slug and enter the title, section, summary and body. Leave the UTC publication time blank to publish now or set a future time to schedule. Plain text articles need no media. For an illustrated article, enter a cover filename from `public/news-media/` and alt text. The cover doubles as the thumbnail unless a separate one is supplied. The optional recording must already be in the same folder.

## News administration and security contract

- Fully public, anonymous GET/HEAD for the feed, archive and article. Only published records, computed at request time. Validate slug and month, use indexed date ranges, projected lists and bounded query time. No public writes. The slug `archive` is reserved.
- Logged-in `/admin/news` lists scheduled stories next due first and published stories newest first, including the archive. Private until published. All articles are admin-managed. Admin receives `news.article.manage` for review and editing, with `news.article.publish` additionally required to create and `news.article.delete` additionally required for permanent deletion. Family and user require explicit grants. No overrides or machine principals.
- POST forms with session CSRF, 5 MiB maximum, allowlisted plain text fields with model limits, no uploads or outbound services. Optional filenames must match the news media allowlist and reference existing public files. Only scheduled stories can change publication time. Published saves preserve the timestamp and URL. Narration is not regenerated. Deletion removes the entire MongoDB article. Existing public media can be shared and remains on disk.
- Escaped Pug, private/no-store, no admin analytics or edge caching. Log failed operations without content. Test access denial, CSRF and origin, invalid inputs, escaping, time boundaries, silent edits and deletion. No new secrets or manual migration. Roll back application code with care as older versions reseed the bundled article.

## Tool Manager publication

Startup seeds `publish_news` under /admin/tools. **The manual tester publishes a real article.** For example, use these arguments only when ready to publish.

```json
{
  "title": "Garden opens for spring",
  "articleText": "The school garden reopened today.\n\nVisitors can follow a new path through the orchard.",
  "imagePrompt": "A winding path through a school orchard in spring, editorial illustration",
  "language": "en",
  "publishDate": ""
}
```

Supply a separate title and plain text body with paragraphs separated by blank lines. The feed excerpt comes from the opening paragraph. Narration includes the title and full text. Use `en` for English (Piper or OmniVoice) or `ja` for Japanese VOICEVOX. One matching voice is chosen randomly per article. The English pool includes available Piper voices and three OmniVoice IDs from the gateway catalog, `omni_anny_en`, `omni_lennart_en` and `omni_popok_en`. Each successful call creates a new permanent URL.

Omit `publishDate` or leave it blank to publish today at the current time. A date in `YYYY-MM-DD` sets publication to midnight UTC on that day. Future dates schedule the article, but its image and audio files are public immediately.

### MP3 encoder

The server needs FFmpeg with `libmp3lame`. On Windows, a normal `npm ci` installs the optional Windows encoder with the app. The tool uses its absolute path so a Windows service can run without the desktop user's PATH. On other systems, or if the optional package is omitted, install FFmpeg on the service account's PATH.

To select a specific installation, set `FFMPEG_PATH` to the absolute executable path in the server environment. This takes priority over both the bundled encoder and PATH. Restart the web service after deploying the change. To verify encoding without publishing, run `npm test -- tests/unit/newsTool.test.js --coverage=false`.

### Publication security contract

- Logged-in tool, no machine principal or admin override. Admin-managed public feed, create only. Admin receives `news.article.publish` by default. Family, user and other roles require explicit grants. Recheck before publishing. Studio also checks generation and library read access. No caller-selected media, owners, paths or URLs.
- Existing Tool Manager POST with session CSRF, no new browser route. Treat tool results as private. Feed HTML remains escaped and private/no-store. Published media is public and cacheable. Never supply confidential material. The prompt and original remain in the authenticated shared Studio library under its normal retention policy, even on subsequent publication failure.
- No uploads. One active publication per process, 180 title, 6,000 text and 4,000 prompt UTF-16 units, up to 100 body paragraphs of 5,000 units each. Configured TTS gateway only for voice discovery and bounded narration. Piper and VOICEVOX use up to 12 calls, 60 seconds and 16 MiB each. OmniVoice receives the full narration once with a 1,800-second gateway timeout, a 1,830-second HTTP timeout and a 64 MiB response limit. One OpenAI Flare image via Studio with its existing limits. No tool retries. Private temporary audio is removed after processing, failed public writes rolled back. Log operation stage and opaque identifiers without article or prompt. Test denied/revoked access, invalid input, missing voices, media failures and rollback.
- Deploy with the MP3 encoder described above, existing Studio and TTS configuration, and writable persistent public/news-media backed up with MongoDB. No new secrets, migrations or edge rules. Disable the tool to stop publication. Existing articles and their files persist until operator deletion.
