const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const authMiddleware = require('../middleware/authMiddleware');
const { validateObjectIdParam } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/overview', analyticsController.getOverview);
router.get('/subjects', analyticsController.getSubjectReports);
router.get('/activity', analyticsController.getUserActivity);
router.get('/recommendations/:mindMapId', validateObjectIdParam('mindMapId'), analyticsController.getMapRecommendations);
router.get('/mindmap/:mindMapId', validateObjectIdParam('mindMapId'), analyticsController.getMindMapAnalytics);

module.exports = router;
