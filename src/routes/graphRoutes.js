const express = require('express');
const graphController = require('../controllers/graphController');
const authMiddleware = require('../middleware/authMiddleware');
const { validateObjectIdParam } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/:mindMapId/bfs', validateObjectIdParam('mindMapId'), graphController.getBFS);
router.get('/:mindMapId/dfs', validateObjectIdParam('mindMapId'), graphController.getDFS);
router.get('/:mindMapId/cycles', validateObjectIdParam('mindMapId'), graphController.getCycleCheck);
router.get('/:mindMapId/topological-sort', validateObjectIdParam('mindMapId'), graphController.getTopologicalSort);
router.get('/:mindMapId/learning-sequence', validateObjectIdParam('mindMapId'), graphController.getLearningSequence);
router.get('/:mindMapId/dependencies/:nodeId', validateObjectIdParam('mindMapId', 'nodeId'), graphController.getDependencies);
router.get('/:mindMapId/related/:nodeId', validateObjectIdParam('mindMapId', 'nodeId'), graphController.getRelatedConcepts);
router.post('/:mindMapId/validate-prerequisite', validateObjectIdParam('mindMapId'), graphController.validatePrerequisite);

module.exports = router;
