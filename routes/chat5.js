const vllmImageLimits = require('../middleware/vllmImageLimits');
const express = require('express');
const router = express.Router();

const path = require('path');
const multer = require('multer');
const MAX_UPLOAD_FILE_SIZE = 25 * 1024 * 1024;
const MAX_UPLOAD_FILES = 10;
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, './tmp_data/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const extension = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + extension);
  }
});
const upload = multer({
  storage: storage,
  limits: {
    fileSize: MAX_UPLOAD_FILE_SIZE,
    files: MAX_UPLOAD_FILES,
  },
});

// Require controller modules.
const controller = require('../controllers/chat5controller');
const chat5DocumentController = require('../controllers/chat5DocumentController');
const quickSettingsController = require('../controllers/chat5QuickSettingsController');
const trainingDataController = require('../controllers/trainingDataController');
const Role = require('../models/role');
const { createRequireCapabilities, PRIVATE_NO_STORE } = require('../middleware/requireCapabilities');
const { createSessionCsrf } = require('../middleware/sessionCsrf');
const chat5Access = require('../middleware/chat5PrivateAccess');
const workHub = require('../middleware/chat5WorkHub');
const { WRITE, MIIEN_ROLE_CAPABILITY_BUNDLES } = require('../utils/miienAuthorizationPolicy');

// Model cards are a shared, admin-managed catalog. Explicit grants may delegate management.
const modelCardAccess = [
  (req, res, next) => {
    res.set('Cache-Control', PRIVATE_NO_STORE);
    res.locals.gtag = false;
    if (!req.isAuthenticated?.()) return res.sendStatus(401);
    return next();
  },
  createRequireCapabilities({
    capabilities: ['ai.model_cards.manage'],
    roleModel: Role,
    roleCapabilityBundles: { admin: ['ai.model_cards.manage'], family: [], user: [] },
  }),
];
const csrf = createSessionCsrf();
const modelCardWrite = [...modelCardAccess, csrf.requireToken];

// Chat5 top page
router.get('/', controller.index);

// Manage model cards
router.get('/ai_model_cards', ...modelCardAccess, csrf.issueToken, controller.ai_model_cards);
router.post('/add_model_card', ...modelCardWrite, controller.add_model_card);
router.post('/ai_model_cards/:id/tokens', ...modelCardWrite, controller.update_model_card_tokens);
router.post('/ai_model_cards/:id/deprecation-date', ...modelCardWrite, controller.update_model_card_deprecation_date);
router.post('/ai_model_cards/:id/delete', ...modelCardWrite, controller.delete_model_card);
router.post('/ai_model_cards/:id', ...modelCardWrite, controller.update_model_card);
router.get('/drafting-presets', controller.viewDraftingPresets);
router.post('/drafting-presets/personality', controller.savePersonalityPreset);
router.post('/drafting-presets/personality/:id/delete', controller.deletePersonalityPreset);
router.post('/drafting-presets/response-type', controller.saveResponseTypePreset);
router.post('/drafting-presets/response-type/:id/delete', controller.deleteResponseTypePreset);
router.get('/quick-settings', quickSettingsController.list);
router.post('/quick-settings', quickSettingsController.create);
router.post('/quick-settings/:id', quickSettingsController.update);
router.post('/quick-settings/:id/delete', quickSettingsController.remove);
router.get('/story_mode/:id', require('../middleware/chat5PrivateAccess').page, controller.story_mode);
router.get('/edit_message/:id', require('../middleware/chat5PrivateAccess').messagePage, controller.edit_message);
router.post('/update_message/:id', require('../middleware/chat5PrivateAccess').messagePage, upload.array('imgs'), controller.update_message);
router.get('/top', require('../middleware/chat5PrivateAccess').listPage, controller.view_chat5_top);
router.post('/training-entries', csrf.requireToken, trainingDataController.createEntry);
router.post('/training-entries/:id/delete', csrf.requireToken, trainingDataController.deleteEntry);
router.get('/chat/:id', chat5Access.page, csrf.issueToken, vllmImageLimits, controller.view_chat5);
router.post('/chat/:id/messages/:messageId/:action', chat5Access.listPage,
  createRequireCapabilities({ capabilities: [WRITE], roleModel: Role, roleCapabilityBundles: MIIEN_ROLE_CAPABILITY_BUNDLES }),
  csrf.requireToken, controller.changeChatMessage);
router.post('/chat/:id/work-hub', chat5Access.listPage,
  createRequireCapabilities({ capabilities: [WRITE], roleModel: Role, roleCapabilityBundles: MIIEN_ROLE_CAPABILITY_BUNDLES }),
  csrf.requireToken, workHub.changeLink);
router.get('/voice/:id', chat5Access.page, csrf.issueToken, vllmImageLimits, controller.view_chat5_voice);
router.post('/chat/:id', chat5Access.page, workHub.preparePost, controller.post_chat5);

// PDF ingestion for Chat5
router.post('/documents/pdf', upload.single('pdf'), chat5DocumentController.uploadPdf);
router.get('/documents/pdf/:jobId', chat5DocumentController.getJob);
router.delete('/documents/pdf/:jobId', chat5DocumentController.deleteJob);

module.exports = router;
