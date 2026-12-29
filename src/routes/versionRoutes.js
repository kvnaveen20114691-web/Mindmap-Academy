const express = require('express');
const versionController = require('../controllers/versionController');
const authMiddleware = require('../middleware/authMiddleware');
const { validateObjectIdParam } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.post('/:mindMapId', validateObjectIdParam('mindMapId'), versionController.createVersionSnapshot);
router.get('/:mindMapId', validateObjectIdParam('mindMapId'), versionController.getVersionsByMindMap);
router.post('/:mindMapId/restore/:versionId', validateObjectIdParam('mindMapId', 'versionId'), versionController.restoreVersion);

module.exports = router;
