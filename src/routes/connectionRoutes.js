const express = require('express');
const connectionController = require('../controllers/connectionController');
const authMiddleware = require('../middleware/authMiddleware');
const { validateObjectIdParam } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.post('/', connectionController.createConnection);
router.get('/mindmap/:mindMapId', validateObjectIdParam('mindMapId'), connectionController.getConnectionsByMindMap);
router.delete('/:id', validateObjectIdParam('id'), connectionController.deleteConnection);

module.exports = router;
