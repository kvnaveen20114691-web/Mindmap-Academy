const { sendSuccess } = require('../utils/apiResponse');
const { checkMapAccess } = require('../services/collaborationService');
const analyticsService = require('../services/analyticsService');
const recommendationService = require('../services/recommendationService');

const getOverview = async (req, res, next) => {
  try {
    const data = await analyticsService.getUserProgressSummary(req.user._id, req.query);
    return sendSuccess(res, {
      message: 'Learning analytics overview retrieved',
      data,
    });
  } catch (error) {
    return next(error);
  }
};

const getSubjectReports = async (req, res, next) => {
  try {
    const reports = await analyticsService.getSubjectWiseReport(req.user._id);
    return sendSuccess(res, {
      message: 'Subject-wise learning report generated',
      data: { reports },
    });
  } catch (error) {
    return next(error);
  }
};

const getMapRecommendations = async (req, res, next) => {
  try {
    const { mindMapId } = req.params;
    await checkMapAccess(mindMapId, req.user, 'viewer');
    const recommendations = await recommendationService.getRecommendationsForMap(
      req.user._id,
      mindMapId
    );
    return sendSuccess(res, {
      message: 'Learning recommendations generated',
      data: recommendations,
    });
  } catch (error) {
    return next(error);
  }
};

const getMindMapAnalytics = async (req, res, next) => {
  try {
    const { mindMapId } = req.params;
    await checkMapAccess(mindMapId, req.user, 'editor');
    const analytics = await analyticsService.getMapLearnerAnalytics(mindMapId);
    return sendSuccess(res, {
      message: 'Mind map learner analytics retrieved',
      data: analytics,
    });
  } catch (error) {
    return next(error);
  }
};

const getUserActivity = async (req, res, next) => {
  try {
    const data = await analyticsService.getUserActivitySummary(req.user._id);
    return sendSuccess(res, {
      message: 'User activity retrieved',
      data,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getOverview,
  getSubjectReports,
  getMapRecommendations,
  getMindMapAnalytics,
  getUserActivity,
};
