const express = require('express');
const nodeController = require('../controllers/nodeController');
const authMiddleware = require('../middleware/authMiddleware');
const { validateObjectIdParam } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.post('/', nodeController.createNode);
router.get('/mindmap/:mindMapId', validateObjectIdParam('mindMapId'), nodeController.getNodesByMindMap);
router.get('/:id', validateObjectIdParam('id'), nodeController.getNodeById);
router.put('/:id', validateObjectIdParam('id'), nodeController.updateNode);
router.delete('/:id', validateObjectIdParam('id'), nodeController.deleteNode);

module.exports = router;
