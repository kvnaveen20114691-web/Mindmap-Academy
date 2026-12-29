const { sendSuccess } = require('../utils/apiResponse');
const { checkMapAccess } = require('../services/collaborationService');
const analyticsService = require('../services/analyticsService');

const getMyProgressList = async (req, res, next) => {
  try {
    const result = await analyticsService.getUserProgressSummary(req.user._id, req.query);
    return sendSuccess(res, {
      message: 'Learning progress summary retrieved',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

const getMapProgress = async (req, res, next) => {
  try {
    await checkMapAccess(req.params.mindMapId, req.user, 'viewer');
    const detail = await analyticsService.getMapProgressDetail(req.user._id, req.params.mindMapId);
    return sendSuccess(res, {
      message: 'Mind map learning progress retrieved',
      data: detail,
    });
  } catch (error) {
    return next(error);
  }
};

const markConceptComplete = async (req, res, next) => {
  try {
    const { mindMapId, nodeId } = req.params;
    await checkMapAccess(mindMapId, req.user, 'viewer');
    const progress = await analyticsService.setNodeCompletion(req.user._id, mindMapId, nodeId, true);
    return sendSuccess(res, {
      message: 'Concept marked as completed',
      data: { progress },
    });
  } catch (error) {
    return next(error);
  }
};

const unmarkConceptComplete = async (req, res, next) => {
  try {
    const { mindMapId, nodeId } = req.params;
    await checkMapAccess(mindMapId, req.user, 'viewer');
    const progress = await analyticsService.setNodeCompletion(req.user._id, mindMapId, nodeId, false);
    return sendSuccess(res, {
      message: 'Concept marked as incomplete',
      data: { progress },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getMyProgressList,
  getMapProgress,
  markConceptComplete,
  unmarkConceptComplete,
};
