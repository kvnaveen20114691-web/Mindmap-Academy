const express = require('express');
const commentController = require('../controllers/commentController');
const authMiddleware = require('../middleware/authMiddleware');
const { validateObjectIdParam } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.post('/', commentController.createComment);
router.get('/mindmap/:mindMapId', validateObjectIdParam('mindMapId'), commentController.getCommentsByMindMap);
router.delete('/:id', validateObjectIdParam('id'), commentController.deleteComment);

module.exports = router;
