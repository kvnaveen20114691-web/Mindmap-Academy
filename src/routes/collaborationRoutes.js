const express = require('express');
const collaborationController = require('../controllers/collaborationController');
const authMiddleware = require('../middleware/authMiddleware');
const { validateObjectIdParam } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/:mindMapId/collaborators', validateObjectIdParam('mindMapId'), collaborationController.getCollaborators);
router.post('/:mindMapId/collaborators', validateObjectIdParam('mindMapId'), collaborationController.addCollaborator);
router.patch('/:mindMapId/collaborators/:userId', validateObjectIdParam('mindMapId', 'userId'), collaborationController.updateCollaboratorRole);
router.delete('/:mindMapId/collaborators/:userId', validateObjectIdParam('mindMapId', 'userId'), collaborationController.removeCollaborator);
router.get('/:mindMapId/activity', validateObjectIdParam('mindMapId'), collaborationController.getActivityLogs);
router.get('/:mindMapId/export', validateObjectIdParam('mindMapId'), collaborationController.exportMindMapStream);

module.exports = router;
