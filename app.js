require('dotenv').config({ quiet: true });

// Core modules
const fs = require('fs');
const path = require('path');
const http = require('http');
const logger = require('./utils/logger');
// Validate private image storage independently of MongoDB; provider calls also
// require a fresh successful probe, so this optional feature fails closed.
void require('./services/gptImageStorageService').initializeStorage();

// NPM packages
const express = require('express');
const bodyParser = require('body-parser');
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const expressSession = require('express-session');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const expressStaticGzip = require('express-static-gzip');
const crypto = require('crypto');
const { ensurePublicTobuyListPath } = require('./utils/publicTobuyList');
const { ensureRequestCounterPath } = require('./utils/requestCounterPath');
const { ensureMinuteLoggerPath } = require('./utils/minuteLoggerPath');
const { ensureDeviceUsagePath } = require('./utils/deviceUsagePath');
const { escapeInlineScriptText, serializeForInlineScript } = require('./utils/safeJson');
const { hasCapabilities, hasPermission } = require('./utils/authorization');
const bellwardPolicy = require('./services/bellward/policy');
const emberwakePolicy = require('./services/emberwake/policy');
const { targetsProtectedStaticDirectory } = require('./utils/protectedStaticPath');
const {
  THREE_ADDONS_PATH,
  THREE_BUILD_PATH,
  THREE_VENDOR_BASE_URL,
} = require('./utils/threeVendor');

// Database models
const { UseraccountModel, RoleModel, HtmlPageRating, BookmarkModel } = require('./database');
const performanceMetrics = require('./services/performanceMetricsService');
const createPerformanceMetricsMiddleware = require('./middleware/performanceMetrics');
const HtmlSamplesCacheService = require('./services/htmlSamplesCacheService');
const secretPublicResponse = require('./middleware/secretPublicResponse');
const createErrorHandler = require('./middleware/errorHandler');
const {
  createDatabaseHealthHandler,
  createDatabaseReadinessMiddleware,
} = require('./middleware/databaseReadiness');
const { sanitizeConnectionError } = require('./services/databaseIncidentStore');
const { DatabaseLifecycleService } = require('./services/databaseLifecycleService');

// Initialize app and server
const app = express();
const server = http.createServer(app);
const databaseLifecycle = new DatabaseLifecycleService();
app.set('logger', logger);
app.set('databaseLifecycle', databaseLifecycle);
app.locals.resolveImageUrl = require('./public/js/libraryImageReference').resolveImageUrl;
app.locals.safeJson = serializeForInlineScript;
app.locals.safeJsonText = escapeInlineScriptText;
const formAssets = require('./utils/formAssets').createFormAssets();
app.locals.formAssetUrl = formAssets.url;

function getPositiveIntegerEnv(name, fallback) {
  const value = Number.parseInt(process.env[name], 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function getBooleanEnv(name, fallback = false) {
  const rawValue = process.env[name];
  if (rawValue === undefined) {
    return fallback;
  }
  return ['1', 'true', 'yes', 'on'].includes(String(rawValue).trim().toLowerCase());
}

function getTrustProxyValue(rawValue) {
  if (rawValue === undefined || rawValue === '') {
    return process.env.NODE_ENV === 'production' ? 1 : false;
  }
  if (rawValue === 'true') return 1;
  if (rawValue === 'false') return false;
  const numericValue = Number.parseInt(rawValue, 10);
  return Number.isFinite(numericValue) ? numericValue : rawValue;
}

function isBcryptHash(value) {
  return typeof value === 'string'
    && /^\$2[aby]\$(0[4-9]|[12]\d|3[01])\$[./A-Za-z0-9]{53}$/.test(value);
}

const isProduction = process.env.NODE_ENV === 'production';
const trustProxyValue = getTrustProxyValue(process.env.TRUST_PROXY);
if (trustProxyValue !== false) {
  app.set('trust proxy', trustProxyValue);
}

app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));

const loginLimiter = rateLimit({
  windowMs: getPositiveIntegerEnv('LOGIN_RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000),
  limit: getPositiveIntegerEnv('LOGIN_RATE_LIMIT_MAX', 10),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: 'Too many login attempts. Please try again later.',
});

const publicWriteLimiter = rateLimit({
  windowMs: getPositiveIntegerEnv('PUBLIC_WRITE_RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000),
  limit: getPositiveIntegerEnv('PUBLIC_WRITE_RATE_LIMIT_MAX', 30),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) => req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS',
});

const telemetryLimiter = rateLimit({
  windowMs: getPositiveIntegerEnv('PUBLIC_TELEMETRY_RATE_LIMIT_WINDOW_MS', 60 * 1000),
  limit: getPositiveIntegerEnv('PUBLIC_TELEMETRY_RATE_LIMIT_MAX', 120),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

// Session middleware
const sessionMiddleware = expressSession({
  name: process.env.SESSION_COOKIE_NAME || 'lentmiien.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: process.env.SESSION_COOKIE_SAMESITE || 'lax',
    secure: getBooleanEnv('SESSION_COOKIE_SECURE', isProduction),
    maxAge: getPositiveIntegerEnv('SESSION_COOKIE_MAX_AGE_MS', 24 * 60 * 60 * 1000),
  },
});
app.use(sessionMiddleware);

// Setup Socket.io
const socketIO = require('./socket_io/index');
const scheduleDailyBatchTrigger = require('./schedulers/batchTrigger');
const scheduleDatabaseUsageMonitor = require('./schedulers/databaseUsageMonitor');
const scheduleAgent5Runner = require('./schedulers/agent5');
const scheduleOpenAIResponseRecovery = require('./schedulers/openaiResponseRecovery');
const scheduleDisasterIngestion = require('./schedulers/disasterIngestion');
const scheduleLogRetention = require('./schedulers/logRetention');
const scheduleOcrEmbeddingReconciliation = require('./schedulers/ocrEmbeddings');
const scheduleEmbeddingQueue = require('./schedulers/embeddingQueue');
const scheduleCodexLogReview = require('./schedulers/codexLogReview');
const scheduleEmergencyStockMaintenance = require('./schedulers/emergencyStockMaintenance');
const schedulePushoverReminders = require('./schedulers/pushoverReminders');
const scheduleRunpodBillingHistory = require('./schedulers/runpodBillingHistory');
const scheduleRunpodPodGuard = require('./schedulers/runpodPodGuard');
const scheduleConnectivityMonitor = require('./schedulers/connectivityMonitor');
const {
  validateBatchDefaultModelSetting,
  validateBatchSummaryModelSetting,
} = require('./services/batchService');
const audioWorkflowService = require('./services/audioWorkflowInstance');
const codexQueueWorker = require('./services/codexQueueWorker');
const myLifeLogService = require('./services/myLifeLogService');
const { seedMissingToolManagerEntries } = require('./services/toolManagerStartupService');
const {
  scheduleHumanToolRequestRecovery,
} = require('./services/humanToolRequestStartupService');
const io = socketIO(server, sessionMiddleware);
require('./socket_io/emberwake').installEmberwake(server, sessionMiddleware);
app.set('io', io);

performanceMetrics.start();
app.use(createPerformanceMetricsMiddleware(performanceMetrics));

// The process stays reachable for readiness checks while MongoDB is unavailable,
// but all application traffic fails fast before body parsing or database middleware.
app.get('/apphealth', createDatabaseHealthHandler());
app.use(createDatabaseReadinessMiddleware());

// Setup webhooks
// app.use(express.text({ type: 'application/json' }));
const webhook = require('./routes/webhook');
app.use('/webhook', webhook);

// Body parsers
const DEFAULT_BODY_LIMIT = '5mb';
app.use(require('./middleware/accountSurfaceBody'));
app.use('/work-hubs', express.urlencoded({ extended: false, limit: '512kb', parameterLimit: 10 }), express.json({ limit: '256kb' }));
// Miien applies small, route-specific parsers after authentication/authorization.
// Dedicated TARIC machine authentication must precede all legacy body parsing/auth.
const taricTool = require('./services/taric');
const localAi = require('./services/localAi');
app.use('/api/binpacking-smallest', require('./routes/binpackingSmallest').createSmallestBoxApiRouter());
app.use('/api/binpacking-multi', require('./routes/binpackingMulti').createMultiBoxRouter({ machine: true }));
app.use('/api/local-ai/v1', require('./routes/localAi').createRouter(localAi, { machine: true }));
app.use('/api/taric/v1', require('./routes/taric').createTaricRouter(taricTool.service));
const amiamiUpload = require('./services/amiamiUpload');
const hardwareWatch = require('./services/hardwareWatch/worker').createWorker();
const isAmiAmiUploadPath = req => /^\/admin\/amiami-items\/upload(?:\/|$)/i.test(req.path);
const isHardwareWatchPath = req => /^\/hardware-watch(?:\/|$)/i.test(req.path);
const isAmiAmiDuplicatesPath = req => /^\/admin\/amiami-items\/duplicates(?:\/|$)/i.test(req.path);
const isTaricAdminPath = req => /^\/admin\/taric(?:\/|$)/i.test(req.path);
const legacyFormParser = bodyParser.urlencoded({ extended: false, limit: DEFAULT_BODY_LIMIT });
const legacyJsonParser = express.json({ limit: DEFAULT_BODY_LIMIT });
const isHealthCheckPath = req => /^\/health-check(?:\/|$)/i.test(req.path);
const isMusicPath = req => /^\/(?:music|admin\/music-test)(?:\/|$)/i.test(req.path);
const isCommonsPrivatePath = req => /^\/commons\/api(?:\/|$)/i.test(req.path);
const isMultiplayerGamePath = req => /^\/(?:emberwake-online|bellward)(?:\/|$)/i.test(req.path);
const isExperimentalModelsPath = req => /^\/admin\/experimental-models(?:\/|$)/i.test(req.path);
const isEmbeddingGemma2Path = req => /^\/admin\/embeddinggemma2(?:\/|$)/i.test(req.path);
const isDecisionsPath = req => /^\/admin\/decisions(?:\/|$)/i.test(req.path);
const isToolTestPath = req => /^\/admin\/tools\/test\/?$/i.test(req.path);
const isOcrPdfHandoffPath = req => /^\/ocr\/jobs\/from-pdf\/?$/i.test(req.path);
const isDocumentToolPath = req => /^\/(?:document-vault|secret-vault|secret-json-vault|insurance)(?:\/|$)/i.test(req.path);
const isLocalAiPath = req => /^\/local-ai(?:\/|$)/i.test(req.path);
const isPackingToolPath = req => /^\/binpacking-(?:smallest|multi)(?:\/|$)/i.test(req.path);
const isMiienPath = req => /^\/chat5\/miien(?:\/|$)/i.test(req.path);
const isUserSettingsPath = req => /^\/(?:settings|admin\/password-reminders|two-factor|login)(?:\/|$)/i.test(req.path);
app.use((req, res, next) => (isHardwareWatchPath(req) || isOcrPdfHandoffPath(req) || isDocumentToolPath(req) || isHealthCheckPath(req) || isDecisionsPath(req) || isToolTestPath(req) || isExperimentalModelsPath(req) || isUserSettingsPath(req) || isPackingToolPath(req) || isLocalAiPath(req) || isEmbeddingGemma2Path(req) || isCommonsPrivatePath(req) || isMultiplayerGamePath(req) || isMiienPath(req) || isMusicPath(req) || isAmiAmiUploadPath(req) || isAmiAmiDuplicatesPath(req) || isTaricAdminPath(req)) ? next() : legacyFormParser(req, res, next));
app.use((req, res, next) => (isHardwareWatchPath(req) || isOcrPdfHandoffPath(req) || isDocumentToolPath(req) || isHealthCheckPath(req) || isDecisionsPath(req) || isToolTestPath(req) || isExperimentalModelsPath(req) || isUserSettingsPath(req) || isPackingToolPath(req) || isLocalAiPath(req) || isEmbeddingGemma2Path(req) || isCommonsPrivatePath(req) || isMultiplayerGamePath(req) || isMiienPath(req) || isMusicPath(req) || isAmiAmiUploadPath(req) || isAmiAmiDuplicatesPath(req) || isTaricAdminPath(req)) ? next() : legacyJsonParser(req, res, next));

// Public hidden request counter endpoint
const requestCounterRouter = require('./routes/request_counter');
const requestCounterPath = ensureRequestCounterPath();
app.use(requestCounterPath, secretPublicResponse, telemetryLimiter, requestCounterRouter);

// Public hidden device usage endpoint
const deviceUsageRouter = require('./routes/device_usage');
const deviceUsagePath = ensureDeviceUsagePath();
app.use(deviceUsagePath, secretPublicResponse, telemetryLimiter, deviceUsageRouter);

// Public hidden minute logger endpoint
const minuteLoggerRouter = require('./routes/minute_logger');
const minuteLoggerPath = ensureMinuteLoggerPath();
app.use(minuteLoggerPath, secretPublicResponse, telemetryLimiter, minuteLoggerRouter);

// Passport setup
app.use(passport.initialize());
app.use(passport.session());
app.use(require('./middleware/twoFactorGate'));
require('./services/twoFactorService').checkConfiguration();

passport.use(
  new LocalStrategy((username, password, done) => {
    UseraccountModel.findOne({ name: username }).then(async (user) => {
      if (!user) {
        return done(null, false, { message: 'Incorrect username.' });
      }

      if (!isBcryptHash(user.hash_password)) {
        logger.warning('Rejected login for account without a bcrypt password hash', {
          category: 'auth',
          metadata: {
            userId: user._id ? user._id.toString() : null,
            username: user.name,
          },
        });
        return done(null, false, { message: 'Password reset required.' });
      }

      bcrypt.compare(password, user.hash_password, (err, isMatch) => {
        if (err) return done(err);
        if (isMatch) {
          return done(null, user);
        } else {
          return done(null, false, { message: 'Incorrect password.' });
        }
      });
    })
    .catch((err) => done(err));
  })
);

passport.serializeUser((user, done) => {
  done(null, user._id);
});

passport.deserializeUser((id, done) => {
  UseraccountModel.findOne({ _id: id })
    .then((user) => {
      done(null, user);
    })
    .catch((err) => done(err));
});

// View engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'pug');
app.use('/two-factor', require('./routes/twoFactor').createTwoFactorRouter());
app.use('/secret-json-vault', require('./routes/jsonVault').createRouter());
app.use('/secret-vault', require('./routes/secretVault').createRouter());
const { Company } = require('./services/bellward/company');
const bellwardCompany = new Company();
app.use('/bellward', require('./routes/bellward').createBellwardRouter({ company: bellwardCompany }));
app.use('/emberwake-online', require('./routes/emberwake').createEmberwakeRouter());

const htmlDirectory = path.join(__dirname, 'public', 'html');
const htmlSamplesCache = new HtmlSamplesCacheService({
  model: HtmlPageRating,
  htmlDirectory,
  ttlMs: getPositiveIntegerEnv('HTML_SAMPLES_CACHE_TTL_MS', 5 * 60 * 1000),
});

require('./services/accountSurfacePolicy').reportPersonalConfiguration();

// Middleware to set res.locals
app.use(async (req, res, next) => {
  res.locals.loggedIn = req.isAuthenticated();
  res.locals.currentPath = req.originalUrl || '/';
  if (res.locals.loggedIn) {
    res.locals.name = req.user.name;
    res.locals.hubRedirect = req.user.redirectToWorkHub;
    res.locals.admin = req.user.type_user === 'admin';
  }
  res.locals.gtag = !res.locals.loggedIn
    && !(process.env.HIDE_GTAG && process.env.HIDE_GTAG === 'YES');

  // Navigation uses typed group/user grants; tool authorization remains in its routes.
  const { resolvePolicy, navigationFor, bookmarkAllowed, GROUPS } = require('./services/accountSurfacePolicy');
  const surfacePolicy = await resolvePolicy(req.isAuthenticated() ? req.user : null, RoleModel);
  req.accountSurfacePolicy = surfacePolicy;
  res.locals.permissions = surfacePolicy.capabilities;
  res.locals.accountNavigation = navigationFor(surfacePolicy, req.user?.navbar_settings || req.user?.mypage_icon_settings);
  res.locals.navigationGroups = GROUPS;

  // Load bookmark links
  const bookmarks = [];
  if (req.isAuthenticated()) {
    try {
      const bookmarkEntries = await BookmarkModel.find({ user: req.user.name })
        .sort({ importance: -1, updatedAt: -1, title: 1 })
        .select({ title: 1, url: 1, importance: 1 })
        .lean()
        .exec();
      bookmarkEntries.forEach((entry) => {
        if (!entry || !entry.title || !entry.url) {
          return;
        }
        if (!bookmarkAllowed(surfacePolicy, entry.url)) return;
        bookmarks.push({
          title: entry.title,
          url: entry.url,
          importance: Number.isFinite(entry.importance) ? entry.importance : 0,
        });
      });
    } catch (error) {
      logger.warning('Unable to hydrate bookmark list', {
        category: 'layout',
        metadata: { error: error.message },
      });
    }
  }
  res.locals.bookmarks = bookmarks;

  // Set social media tags
  res.locals.og_title = 'Lennart\'s Website';
  res.locals.og_type = 'website';
  res.locals.og_url = 'https://home.lentmiien.com/';
  res.locals.og_image = 'https://home.lentmiien.com/image.jpg';
  res.locals.og_description = 'Welcome to the digital home of Lennart, where technology meets culinary art and cultural exploration. Based in Japan with Swedish origins, I am a seasoned programmer specializing in JavaScript, AI, and machine learning. I lead a dynamic team to enhance English customer service through innovative tech solutions. Beyond programming, I indulge in fusing Swedish and Japanese culinary traditions, finding joy in creating nutritious and delicious dishes. My life in Japan enriches me deeply, embracing its culture in my journey of personal and professional growth. Through this website, I aim to share my adventures in integrating technology with everyday life, culinary experiments, and the insights gained from my cross-cultural experiences. Join me in exploring the seamless blend of innovation, tradition, and natural beauty.';
  res.locals.og_site_name = 'Lennart\'s Website';
  res.locals.og_image_width = '1200';
  res.locals.og_image_height = '630';
  res.locals.twitter_card = 'summary_large_image';
  res.locals.twitter_creator = '@lentmiien';
  res.locals.twitter_title = 'Lennart\'s Website';
  res.locals.twitter_description = 'Welcome to the digital home of Lennart, where technology meets culinary art and cultural exploration. Based in Japan with Swedish origins, I am a seasoned programmer specializing in JavaScript, AI, and machine learning. I lead a dynamic team to enhance English customer service through innovative tech solutions. Beyond programming, I indulge in fusing Swedish and Japanese culinary traditions, finding joy in creating nutritious and delicious dishes. My life in Japan enriches me deeply, embracing its culture in my journey of personal and professional growth. Through this website, I aim to share my adventures in integrating technology with everyday life, culinary experiments, and the insights gained from my cross-cultural experiences. Join me in exploring the seamless blend of innovation, tradition, and natural beauty.';
  res.locals.twitter_image = 'https://home.lentmiien.com/image.jpg';
  res.locals.twitter_image_alt = 'A fusion of Swedish and Japanese cultures set within a modern, technology-driven landscape. Picture a serene Japanese garden blending seamlessly into a snowy Swedish forest. In the foreground, a traditional Swedish wooden table filled with a mix of Japanese and Swedish dishes, expertly prepared and beautifully presented. Scattered among these dishes are subtle elements of technology, such as a futuristic AI interface and small, high-tech gadgets that enhance the dining experience. A harmonious blend of nature, technology, gastronomy, and cultural integration, capturing the essence of a balanced, innovative lifestyle.';

  res.locals.htmlPaths = await htmlSamplesCache.getSamples();

  next();
});

app.get('/', (req, res, next) => {
  if (typeof req.isAuthenticated === 'function' && req.isAuthenticated()) {
    return res.redirect('/mypage');
  }
  return next();
});

// Keep every static mount from exposing new GPT Image storage via aliases/symlinks.
const { guardStaticMedia } = require('./services/gptImageStorageService');
const imageSafeStatic = (root, options) => guardStaticMedia(root, express.static(root, options));
const imageSafeStaticGzip = (root, options) => guardStaticMedia(root, expressStaticGzip(root, options));

// ----- VUE APP -----
app.use((req, res, next) => {
  if ("VUE_PATH" in process.env && req.isAuthenticated && req.isAuthenticated()) {
    imageSafeStatic(process.env.VUE_PATH)(req, res, next);
  } else {
    next();
  }
});
// -------------------

app.get('/html/lego_sculpture_converter.html', isAuthenticated, (_req, res) => {
  res.redirect('/lego-sculpture-converter');
});

const protectedStaticDirectories = [
  'audio',
  'imgen',
  'mp3',
  'ocr',
  'ocr_tts',
  'pixal3d-models',
  'temp',
  'trellis2-models',
  'video',
];
const protectedStaticDirectorySet = new Set(protectedStaticDirectories);
app.use((req, res, next) => {
  let isProtected;
  try {
    isProtected = targetsProtectedStaticDirectory(
      req.path || req.originalUrl || req.url,
      protectedStaticDirectorySet
    );
  } catch (error) {
    return res.status(400).send('Invalid URL path.');
  }

  if (!isProtected) {
    return next();
  }

  return isAuthenticated(req, res, () => {
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    return next();
  });
});
protectedStaticDirectories.forEach((directory) => {
  app.use(`/${directory}`, isAuthenticated, imageSafeStatic(path.join(__dirname, 'public', directory), {
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    },
  }));
});

// Serve static files
app.get('/assets/forms/:revision/:filename', formAssets.serve);
app.use('/commons', imageSafeStatic(path.join(__dirname, 'public', 'commons'), {
  index: false, redirect: false, maxAge: '1h',
  setHeaders(res, filename) {
    if (/\.v1(?:\.2)?\.webp$/.test(filename)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  },
}));
app.use(imageSafeStatic(path.join(__dirname, 'public')));
app.use('/vendor/katex', imageSafeStatic(path.join(__dirname, 'node_modules', 'katex', 'dist')));
app.use('/vendor/mermaid', imageSafeStatic(path.join(__dirname, 'node_modules', 'mermaid', 'dist')));
app.use('/vendor/dompurify', imageSafeStatic(path.join(__dirname, 'node_modules', 'dompurify', 'dist')));
const immutableVendorOptions = { immutable: true, maxAge: '1y' };
app.use(`${THREE_VENDOR_BASE_URL}/build`, imageSafeStatic(THREE_BUILD_PATH, immutableVendorOptions));
app.use(`${THREE_VENDOR_BASE_URL}/addons`, imageSafeStatic(THREE_ADDONS_PATH, immutableVendorOptions));

// Keep the original URLs available for preview pages opened before the versioned asset rollout.
app.use('/vendor/three/build', imageSafeStatic(THREE_BUILD_PATH));
app.use('/vendor/three/addons', imageSafeStatic(THREE_ADDONS_PATH));

// Middleware for caching static files
app.use('/img', imageSafeStatic(path.join(__dirname, 'public', 'img'), {
  maxAge: '1y',
  immutable: true,
}));
app.use('/mp3', imageSafeStatic(path.join(__dirname, 'public', 'mp3'), {
  maxAge: '1y',
  immutable: true,
}));

// Routes
const indexRouter = require('./routes/index');
const apiRouter = require('./routes/api');
const dummyapiRouter = require('./routes/dummyapi');
const dummyDebugApiRouter = require('./routes/dummy_debug_api');
const blogRouter = require('./routes/blog');
const cookingPublicRouter = require('./routes/cooking_public');
const mypageRouter = require('./routes/mypage');
const learningRouter = require('./routes/learning');
const chatRouter = require('./routes/chat');
const chat2Router = require('./routes/chat2');
const chat3Router = require('./routes/chat3');
const chat4Router = require('./routes/chat4');
const chat5Router = require('./routes/chat5');
const openaiRouter = require('./routes/openai');
const embeddingRouter = require('./routes/embedding');
const gptdocumentRouter = require('./routes/gptdocument');
const legacyBudgetRouter = require('./routes/budget');
const accountingRouter = require('./routes/accounting');
const cookingRouter = require('./routes/cooking');
const healthRouter = require('./routes/health');
const boxRouter = require('./routes/box');
const binPackingRouter = require('./routes/binpacking');
const quicknoteRouter = require('./routes/quicknote');
const esRouter = require('./routes/es');
const receiptRouter = require('./routes/receipt');
const productRouter = require('./routes/product_details');
const galleryRouter = require('./routes/gallery');
const payrollRouter = require('./routes/payroll');
const scheduleTaskRouter = require('./routes/scheduleTaskRoute');
const imageGenRouter = require('./routes/image_gen');
const gptImageRouter = require('./routes/gpt_image');
const musicRouter = require('./routes/music');
const ocrRouter = require('./routes/ocr');
const ocrTtsRouter = require('./routes/ocr_tts');
const asrRouter = require('./routes/asr');
const soraRouter = require('./routes/sora');
const qwen3LoraRouter = require('./routes/qwen3_lora');
const trellis2Router = require('./routes/trellis2');
const pixal3dRouter = require('./routes/pixal3d');
const promptTo3dRouter = require('./routes/prompt_to_3d');
const modelPreviewerRouter = require('./routes/model_previewer');
const legoSculptureConverterRouter = require('./routes/lego_sculpture_converter');
const codexRouter = require('./routes/codex');
const codexLogReviewRouter = require('./routes/codexLogReview');
const askLennartAdminRouter = require('./routes/askLennartAdmin');
const adminRouter = require('./routes/admin');
const runpodAdminRouter = require('./routes/runpodAdmin');
const tmpFilesRouter = require('./routes/tmp_files');
const yamlRouter = require('./routes/yaml');
const shoppingListRouter = require('./routes/shopping_list');
const publicTobuyListRouter = require('./routes/public_tobuy_list');
const bookmarkRouter = require('./routes/bookmarks');
const clusterPlannerRouter = require('./routes/ai_cluster_planner');
const pushoverReminderRouter = require('./routes/pushover_reminders');
const publicTobuyListPath = ensurePublicTobuyListPath();

app.use('/', indexRouter);
app.use('/', dummyDebugApiRouter);
app.use(publicTobuyListPath, secretPublicResponse, publicWriteLimiter, publicTobuyListRouter);
app.use('/api', isAuthenticated, apiRouter);
app.use('/mydhlapi/test', dummyapiRouter);
app.use('/webapi/servlet', dummyapiRouter);
app.use('/news', require('./routes/news'));
app.use('/admin/news', require('./routes/newsAdmin'));
app.use('/blog', blogRouter);
app.use('/cookingp', cookingPublicRouter);
app.use('/yaml-viewer', yamlRouter);
app.use('/settings', require('./routes/userSettings').createUserSettingsRouter());
app.use('/work-hubs', isAuthenticated, require('./routes/workHubs'));
app.use('/mypage', (req, res, next) => {
  if (!req.isAuthenticated?.() && (req.path.startsWith('/api/') || req.path === '/icon-settings')) {
    return res.status(401).set('Cache-Control', 'private, no-store').json({ ok: false, error: 'Login required.' });
  }
  return isAuthenticated(req, res, next);
}, mypageRouter);
app.use('/commons', require('./routes/commons').createCommonsRouter());
app.use('/learning', isAuthenticated, learningRouter);
app.use('/chat', isAuthenticated, authorize("chat"), chatRouter);
app.use('/chat2', isAuthenticated, authorize("chat2"), chat2Router);
app.use('/chat3', isAuthenticated, authorize("chat3"), chat3Router);
app.use('/chat4', isAuthenticated, authorize("chat4"), chat4Router);
app.use('/chat5/miien', require('./controllers/miienController'));
app.use('/chat5/chat/:id/export', require('./routes/chat5Export').createChat5ExportRouter());
app.use('/local-ai', require('./routes/localAi').createRouter(localAi));
app.use('/chat5', isAuthenticated, authorize("chat5"), chat5Router);
app.use('/openai', isAuthenticated, authorize("openai"), openaiRouter);
app.use('/embedding', isAuthenticated, authorize("embedding"), embeddingRouter);
app.use('/gptdocument', isAuthenticated, authorize("gptdocument"), gptdocumentRouter);
app.use('/accounting', isAuthenticated, authorize("accounting"), accountingRouter);
app.use('/budget', isAuthenticated, authorize("budget"), accountingRouter);
app.use('/accounting/legacy', isAuthenticated, authorize("accounting"), legacyBudgetRouter);
app.use('/cooking', isAuthenticated, authorize("cooking"), cookingRouter);
app.use('/health-check', require('./routes/healthCheck').createHealthCheckRouter({ roleModel: RoleModel }));
app.use('/health', isAuthenticated, authorize("health"), healthRouter);
app.use('/box', isAuthenticated, authorize("box"), boxRouter);
app.use('/binpacking-smallest', require('./routes/binpackingSmallest').createSmallestBoxRouter());
app.use('/binpacking-multi', require('./routes/binpackingMulti').createMultiBoxRouter());
app.use('/binpacking', isAuthenticated, authorize("binpacking"), binPackingRouter);
app.use('/quicknote', isAuthenticated, authorize("quicknote"), quicknoteRouter);
app.use('/es', isAuthenticated, authorize("emergencystock"), esRouter);
app.use('/receipt', isAuthenticated, authorize("receipt"), receiptRouter);
app.use('/product', isAuthenticated, authorize("product"), productRouter);
app.use('/ai-cluster-planner', isAuthenticated, authorize("test"), clusterPlannerRouter);
app.use('/hardware-watch', require('./routes/hardwareWatch').createHardwareWatchRouter());
app.use('/gallery', isAuthenticated, authorize("gallery"), galleryRouter);
app.use('/payroll', isAuthenticated, authorize("payroll"), payrollRouter);
app.use('/scheduleTask', isAuthenticated, authorize("scheduletask"), scheduleTaskRouter);
app.use('/shopping-list', isAuthenticated, authorize("shoppinglist"), shoppingListRouter);
app.use('/bookmarks', isAuthenticated, bookmarkRouter);
app.use('/reminders', isAuthenticated, pushoverReminderRouter);
app.use('/image_gen', isAuthenticated, authorize("image_gen"), imageGenRouter);
app.use('/gpt-image', gptImageRouter);
app.use('/music', isAuthenticated, musicRouter);
const documentVault = require('./services/documentVault/worker');
const insurance = require('./services/insuranceService');
app.use('/insurance', require('./routes/insurance').createRouter());
app.use('/document-vault', require('./routes/documentVault').createRouter());
app.use('/ocr', isAuthenticated, authorize("ocr"), ocrRouter);
app.use('/ocr-tts', isAuthenticated, authorize("ocr"), ocrTtsRouter);
app.use('/asr', isAuthenticated, authorize("asr"), asrRouter);
app.use('/sora', isAuthenticated, authorize("sora"), soraRouter);
app.use('/qwen3-lora', isAuthenticated, qwen3LoraRouter);
app.use('/trellis2', isAuthenticated, trellis2Router);
app.use('/pixal3d', isAuthenticated, pixal3dRouter);
app.use('/prompt-to-3d', isAuthenticated, promptTo3dRouter);
app.use('/model-previewer', isAuthenticated, modelPreviewerRouter);
app.use('/lego-sculpture-converter', isAuthenticated, legoSculptureConverterRouter);
app.use('/codex', isAuthenticated, codexRouter);
app.use('/codex-log-review', isAuthenticated, isAdmin, codexLogReviewRouter);
app.use('/tmp-files', isAuthenticated, isAdmin, tmpFilesRouter);
app.use('/admin/ask-lennart', isAuthenticated, askLennartAdminRouter);
app.use('/admin/runpod', isAuthenticated, isAdmin, runpodAdminRouter);
app.use('/admin/connectivity', require('./routes/connectivity').createConnectivityRouter());
app.use('/admin/database-viewer', (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
app.use('/admin/taric', require('./routes/taricAdmin').createTaricAdminRouter(taricTool.service));
app.use('/admin/amiami-items/upload', require('./routes/amiamiUpload').createAmiAmiUploadRouter(amiamiUpload));
app.use('/admin/amiami-items/duplicates', require('./routes/amiamiDuplicates').createAmiAmiDuplicatesRouter());
app.use('/admin/amiami-items', require('./routes/amiamiItems').createAmiAmiItemsRouter());
app.use('/admin/experimental-models', require('./routes/experimentalModels').createRouter());
app.use('/admin/decisions', require('./routes/decisions').createRouter());
app.use('/admin/embeddinggemma2', require('./routes/embeddinggemma2').createRouter());
app.use('/admin/password-reminders', require('./routes/passwordReminders').createPasswordRemindersRouter());
app.use('/admin', isAuthenticated, isAdmin, adminRouter);

app.post(
  '/login',
  loginLimiter,
  require('./routes/twoFactor').privateResponse,
  express.urlencoded({ extended: false, limit: '4kb', parameterLimit: 3 }),
  require('./routes/twoFactor').csrf.requireToken,
  require('./routes/twoFactor').passwordLogin(passport),
  require('./routes/twoFactor').requestError
);


// Helper: constant-time compare to avoid timing attacks
function timingSafeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getBearerToken(req) {
  const auth = req.get('authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

function isApiRequest(req) {
  // Works whether or not the middleware is mounted globally or on a router
  return req.originalUrl && req.originalUrl.startsWith('/api');
}

// Authentication and authorization middlewares
function isAuthenticated(req, res, next) {
  // 1) Session-based authentication (e.g., Passport)
  if (typeof req.isAuthenticated === 'function' && req.isAuthenticated()) {
    req.authType = 'session';
    return next();
  }

  // 2) API key for /api routes
  if (isApiRequest(req)) {
    const token = getBearerToken(req);
    const expected = process.env.API_KEY;

    if (expected && token && timingSafeEqual(token, expected)) {
      req.authType = 'apiKey';
      return next();
    }

    // For API routes, return JSON 401 (never redirect)
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // 3) Non-API routes: keep existing redirect behavior
  return res.redirect('/login');
}

function authorize(routeName) {
  return async (req, res, next) => {
    if (await hasPermission(req.user, routeName, { roleModel: RoleModel })) {
      return next();
    }

    res.status(403).render('accessDenied', {
      title: 'Access Denied',
      message: 'You do not have permission to access this page.',
      user: req.user,
    });
  };
}

function isAdmin(req, res, next) {
  if (req.user.type_user === 'admin') {
    return next();
  }
  res.redirect('/');
}

// ----- GAMES -----
const gamesDirectory = path.join(__dirname, 'games');
const gamesWithAlias = new Set(['lentmanc_game', 'friendly-monsters', 'lentmanc_game_v2']);

// Helper function to determine Content-Type based on file extension
const getContentType = (filepath) => {
  const ext = path.extname(filepath).toLowerCase();
  switch (ext) {
    case '.html':
      return 'text/html';
    case '.js':
      return 'application/javascript';
    case '.css':
      return 'text/css';
    case '.data':
      return 'application/octet-stream';
    case '.wasm':
      return 'application/wasm';
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.ico':
      return 'image/x-icon';
    default:
      return 'application/octet-stream';
  }
};

// Middleware to serve each game with gzip support
const serveGames = () => {
  fs.readdirSync(gamesDirectory).forEach(gameFolder => {
    const gamePath = path.join(gamesDirectory, gameFolder);
    if (fs.statSync(gamePath).isDirectory()) {
      const staticOptions = {
        enableBrotli: true, // Enable Brotli if you have .br files
        orderPreference: ['br', 'gz'], // Prioritize Brotli over gzip
        setHeaders: (res, filepath) => {
          if (filepath.endsWith('.gz') || filepath.endsWith('.br')) {
            // Determine the original file extension
            let originalExt = path.extname(filepath.slice(0, filepath.lastIndexOf('.')));
            if (!originalExt) originalExt = path.extname(filepath);

            // Set the correct Content-Type
            const contentType = getContentType(filepath.slice(0, filepath.lastIndexOf('.')));
            if (contentType) {
              res.setHeader('Content-Type', contentType);
            }

            // Set Content-Encoding based on the compression
            if (filepath.endsWith('.gz')) {
              res.setHeader('Content-Encoding', 'gzip');
            } else if (filepath.endsWith('.br')) {
              res.setHeader('Content-Encoding', 'br');
            }
          }
        }
      };
      app.use(`/${gameFolder}`, imageSafeStaticGzip(gamePath, staticOptions));
      if (gamesWithAlias.has(gameFolder)) {
        app.use(`/games/${gameFolder}`, imageSafeStaticGzip(gamePath, staticOptions));
      }
    }
  });
};

const formatGameName = (gameFolder) => gameFolder
  .split(/[-_]+/)
  .filter(Boolean)
  .map(word => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
  .join(' ');

const getAvailableGames = () => fs.readdirSync(gamesDirectory, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => ({
    name: entry.name === 'lentmanc_game'
      ? 'The great adventure'
      : entry.name === 'lentmanc_game_v2' ? 'The great adventure II · Across the Hand (3D)'
      : entry.name === 'friendly-monsters' ? 'ともだちと、とんでもない幸運 · Friendly Monsters' : formatGameName(entry.name),
    href: gamesWithAlias.has(entry.name)
      ? `/games/${encodeURIComponent(entry.name)}/`
      : `/${encodeURIComponent(entry.name)}`,
  }))
  .sort((first, second) => first.name.localeCompare(second.name));

// Initialize serving of games
serveGames();

// Main route to display all available games
app.get('/games', async (req, res) => {
  const games = getAvailableGames();
  res.vary('Cookie');
  if (req.isAuthenticated?.()) {
    res.set('Cache-Control', 'private, no-store');
    const bellward = await bellwardPolicy.listing(req, RoleModel, bellwardCompany);
    if (bellward) games.unshift(bellward);
    if (await hasCapabilities(req.user, [emberwakePolicy.PLAY], { roleModel: RoleModel, roleCapabilityBundles: emberwakePolicy.BUNDLES })) {
      games.unshift({ name: 'Emberwake Together · Multiplayer', href: '/emberwake-online/' });
    }
  }
  res.render('games', {
    pageTitle: 'Games',
    games,
  });
});
// -----------------

app.use(createErrorHandler(logger));

// Start the HTTP listener in readiness mode. Database-backed work starts once the
// lifecycle service has established the initial MongoDB connection.
const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
  logger.notice(`Server listening on port ${PORT}`, {
    category: 'server',
    metadata: { readiness: 'waiting_for_database' },
  });
});

server.on('error', (err) => {
  logger.error('Server encountered an error', { category: 'server', metadata: { error: err } });
});

// Local file retention is intentionally independent of MongoDB availability.
scheduleLogRetention();
require('./schedulers/experimentalModelsCleanup')();
// Connectivity observations continue while local MongoDB is unavailable.
scheduleConnectivityMonitor({ localPort: () => server.address()?.port });

let databaseServicesStarted = false;
let databaseServicesNeedRecovery = false;
function startDatabaseServices() {
  if (databaseServicesStarted) return;
  databaseServicesStarted = true;

  require('./services/smallestBoxCatalogService').catalogService.initialize().catch(error => {
    logger.error('Shared box catalog migration failed; check legacy admin catalogs and PACKING_CATALOG_SOURCE_OWNER_ID', {
      category: 'binpacking_smallest', metadata: { code: error.code || 'MIGRATION_FAILED' },
    });
  });

  const starters = [
    ['Insurance invoice importer', () => insurance.start()],
    ['Document vault worker', () => documentVault.worker.start()],
    ['TARIC worker', () => taricTool.worker.start()],
    ['AmiAmi HTML import worker', () => amiamiUpload.start()],
    ['Hardware Watch worker', () => hardwareWatch.start()],
    ['daily batch trigger', () => scheduleDailyBatchTrigger(app)],
    ['database usage monitor', scheduleDatabaseUsageMonitor],
    ['Agent5 scheduler', scheduleAgent5Runner],
    ['OpenAI response recovery', () => scheduleOpenAIResponseRecovery(app)],
    ['human tool request recovery', scheduleHumanToolRequestRecovery],
    ['disaster ingestion', scheduleDisasterIngestion],
    ['OCR embedding reconciliation', scheduleOcrEmbeddingReconciliation],
    ['embedding queue', scheduleEmbeddingQueue],
    ['Work hub summaries', require('./schedulers/workHubNightly')],
    ['Codex log review', scheduleCodexLogReview],
    ['emergency stock maintenance', scheduleEmergencyStockMaintenance],
    ['Pushover reminders', schedulePushoverReminders],
    ['Runpod billing history synchronization', scheduleRunpodBillingHistory],
    ['Runpod automatic cost guard', scheduleRunpodPodGuard],
  ];

  starters.forEach(([name, start]) => {
    try {
      start();
    } catch (error) {
      logger.error('Failed to start database-dependent background service', {
        category: 'startup:database_services',
        metadata: { name, error: error.message },
      });
    }
  });

  localAi.worker.start();
  seedMissingToolManagerEntries();
  require('./services/gptImageModelCardAudit').auditGptImageModelCards().catch(() => {
    logger.warning('Unable to audit GPT Image model cards at startup; check database availability', {
      category: 'gpt_image_model_cards',
    });
  });
  validateBatchDefaultModelSetting().catch((error) => {
    logger.warning('Unable to validate the batch default model setting at startup', {
      category: 'batch',
      metadata: { error: error.message },
    });
  });
  validateBatchSummaryModelSetting().catch((error) => {
    logger.warning('Unable to validate the batch summary model setting at startup', {
      category: 'batch',
      metadata: { error: error.message },
    });
  });
  if (getBooleanEnv('CODEX_WEB_WORKER_ENABLED', getBooleanEnv('CODEX_WORKER_ENABLED', true))) {
    codexQueueWorker.start();
  } else {
    logger.notice('Embedded Codex queue worker disabled by configuration', {
      category: 'codex_tool',
    });
  }
  audioWorkflowService.start().catch((error) => {
    logger.error('Failed to start audio workflow service', {
      category: 'audio_workflow',
      metadata: { error: error.message },
    });
  });
  myLifeLogService.init().catch((error) => {
    logger.error('Failed to initialize life log caches after database connection', {
      category: 'life_log',
      metadata: { error: error?.message || String(error) },
    });
  });

  logger.notice('Database-dependent background services started', {
    category: 'startup:database_services',
  });
}

databaseLifecycle.on('ready', startDatabaseServices);
databaseLifecycle.on('ready', () => {
  require('./services/newsPublishing').seedArticle(require('./content/news/emberwake-frontiers.json'))
    .catch(error => logger.error('Could not publish the Emberwake release article', {
      category: 'news', metadata: { errorName: error.name }
    }));
});
// Remove our listener before re-raising so normal process termination is preserved.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, async () => {
    insurance.stop();
    documentVault.worker.stop();
    localAi.worker.stop();
    taricTool.worker.stop();
    amiamiUpload.stop();
    hardwareWatch.stop();
    try { await bellwardCompany.shutdown(); }
    catch (error) { logger.error('Bellward shutdown checkpoint failed', { category: 'bellward.persistence', metadata: { errorName: error.name } }); }
    try { await require('./services/emberwake').shutdown(); }
    catch (error) { logger.error('Emberwake shutdown checkpoint failed', { category: 'emberwake.persistence', metadata: { errorName: error.name } }); }
    process.kill(process.pid, signal);
  });
}
databaseLifecycle.on('unavailable', () => {
  const harbor = require('./services/emberwake');
  if (harbor.sea) harbor.fail(new Error('Database unavailable'));
  insurance.stop();
  documentVault.worker.stop();
  localAi.worker.stop();
  taricTool.worker.stop();
  amiamiUpload.stop();
  hardwareWatch.stop();
  databaseServicesNeedRecovery = databaseServicesStarted;
  io.disconnectSockets?.(true);
});
databaseLifecycle.on('recovered', () => {
  insurance.start();
  documentVault.worker.start();
  localAi.worker.start();
  taricTool.worker.start();
  amiamiUpload.start();
  hardwareWatch.start();
  if (!databaseServicesNeedRecovery) return;
  databaseServicesNeedRecovery = false;
  audioWorkflowService.resumeAfterDatabaseRecovery().catch((error) => {
    logger.error('Failed to resume audio workflow after database recovery', {
      category: 'audio_workflow',
      metadata: { error: error.message },
    });
  });
  myLifeLogService.refreshCaches().catch((error) => {
    logger.error('Failed to refresh life log caches after database recovery', {
      category: 'life_log',
      metadata: { error: error?.message || String(error) },
    });
  });
});
databaseLifecycle.start().catch((error) => {
  logger.error('Database lifecycle stopped unexpectedly', {
    category: 'database_availability',
    metadata: { error: sanitizeConnectionError(error) },
  });
});
