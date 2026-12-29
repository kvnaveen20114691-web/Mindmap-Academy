const { sendSuccess } = require('../utils/apiResponse');
const AppError = require('../utils/AppError');
const { isValidObjectId } = require('../utils/validators');
const { checkMapAccess } = require('../services/collaborationService');
const graphService = require('../services/graphService');
const { validateCandidateConnection } = require('../services/dependencyService');

const getBFS = async (req, res, next) => {
  try {
    const { mindMapId } = req.params;
    await checkMapAccess(mindMapId, req.user, 'viewer');

    if (req.query.startNodeId && !isValidObjectId(req.query.startNodeId)) {
      return next(new AppError('Invalid startNodeId format', 400));
    }

    const result = await graphService.runBFS(mindMapId, req.query.startNodeId, {
      undirected: req.query.undirected === 'true',
    });

    return sendSuccess(res, { message: 'BFS traversal completed', data: result });
  } catch (error) {
    return next(error);
  }
};

const getDFS = async (req, res, next) => {
  try {
    const { mindMapId } = req.params;
    await checkMapAccess(mindMapId, req.user, 'viewer');

    if (req.query.startNodeId && !isValidObjectId(req.query.startNodeId)) {
      return next(new AppError('Invalid startNodeId format', 400));
    }

    const result = await graphService.runDFS(mindMapId, req.query.startNodeId, {
      undirected: req.query.undirected === 'true',
    });

    return sendSuccess(res, { message: 'DFS traversal completed', data: result });
  } catch (error) {
    return next(error);
  }
};

const getCycleCheck = async (req, res, next) => {
  try {
    const { mindMapId } = req.params;
    await checkMapAccess(mindMapId, req.user, 'viewer');

    const result = await graphService.analyzeCycles(mindMapId);
    return sendSuccess(res, { message: 'Cycle detection completed', data: result });
  } catch (error) {
    return next(error);
  }
};

const getTopologicalSort = async (req, res, next) => {
  try {
    const { mindMapId } = req.params;
    await checkMapAccess(mindMapId, req.user, 'viewer');

    const result = await graphService.getTopologicalOrder(mindMapId);
    return sendSuccess(res, { message: 'Topological sort completed', data: result });
  } catch (error) {
    return next(error);
  }
};

const getLearningSequence = async (req, res, next) => {
  try {
    const { mindMapId } = req.params;
    await checkMapAccess(mindMapId, req.user, 'viewer');

    if (req.query.targetNodeId && !isValidObjectId(req.query.targetNodeId)) {
      return next(new AppError('Invalid targetNodeId format', 400));
    }

    const result = await graphService.getLearningSequenceForUser(
      mindMapId,
      req.user._id,
      req.query.targetNodeId || null
    );

    return sendSuccess(res, { message: 'Learning sequence generated', data: result });
  } catch (error) {
    return next(error);
  }
};

const getDependencies = async (req, res, next) => {
  try {
    const { mindMapId, nodeId } = req.params;
    await checkMapAccess(mindMapId, req.user, 'viewer');

    const result = await graphService.getNodeDependenciesForUser(mindMapId, req.user._id, nodeId);
    return sendSuccess(res, { message: 'Dependency check completed', data: result });
  } catch (error) {
    return next(error);
  }
};

const getRelatedConcepts = async (req, res, next) => {
  try {
    const { mindMapId, nodeId } = req.params;
    await checkMapAccess(mindMapId, req.user, 'viewer');

    const result = await graphService.discoverRelatedConcepts(
      mindMapId,
      nodeId,
      req.query.maxDepth
    );
    return sendSuccess(res, { message: 'Related concepts discovered', data: result });
  } catch (error) {
    return next(error);
  }
};

const validatePrerequisite = async (req, res, next) => {
  try {
    const { mindMapId } = req.params;
    const { sourceNodeId, targetNodeId, relationshipType = 'prerequisite' } = req.body;

    if (!sourceNodeId || !targetNodeId) {
      return next(new AppError('sourceNodeId and targetNodeId are required', 422));
    }
    if (!isValidObjectId(sourceNodeId) || !isValidObjectId(targetNodeId)) {
      return next(new AppError('Invalid sourceNodeId or targetNodeId format', 400));
    }

    await checkMapAccess(mindMapId, req.user, 'viewer');

    const result = await validateCandidateConnection(
      mindMapId,
      sourceNodeId,
      targetNodeId,
      relationshipType
    );

    return sendSuccess(res, {
      message: 'Prerequisite relationship is valid (acyclic)',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getBFS,
  getDFS,
  getCycleCheck,
  getTopologicalSort,
  getLearningSequence,
  getDependencies,
  getRelatedConcepts,
  validatePrerequisite,
};
