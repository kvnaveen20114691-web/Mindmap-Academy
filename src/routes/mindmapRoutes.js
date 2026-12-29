const express = require('express');
const mindmapController = require('../controllers/mindmapController');
const authMiddleware = require('../middleware/authMiddleware');
const { validateObjectIdParam } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.post('/', mindmapController.createMindMap);
router.get('/', mindmapController.getMindMaps);
router.get('/:id', validateObjectIdParam('id'), mindmapController.getMindMapById);
router.put('/:id', validateObjectIdParam('id'), mindmapController.updateMindMap);
router.delete('/:id', validateObjectIdParam('id'), mindmapController.deleteMindMap);

module.exports = router;
