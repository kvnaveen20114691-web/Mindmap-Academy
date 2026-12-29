const Node = require('../models/Node');
const Connection = require('../models/Connection');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/apiResponse');
const { isValidObjectId } = require('../utils/validators');
const collaborationService = require('../services/collaborationService');
const { streamMindMapExport } = require('../services/fileService');

const getCollaborators = async (req, res, next) => {
  try {
    const data = await collaborationService.listCollaborators(req.params.mindMapId, req.user);
    return sendSuccess(res, { message: 'Collaborators retrieved', data });
  } catch (error) {
    return next(error);
  }
};

const addCollaborator = async (req, res, next) => {
  try {
    const { userId, email, role } = req.body;
    if (!userId && !email) {
      return next(new AppError('Provide either userId or email of the collaborator', 422));
    }
    if (userId && !isValidObjectId(userId)) {
      return next(new AppError('Invalid userId format', 400));
    }

    const collaborators = await collaborationService.addOrUpdateCollaborator(
      req.params.mindMapId,
      req.user,
      { userId, email, role }
    );

    return sendSuccess(res, {
      message: 'Collaborator added/updated successfully',
      data: { collaborators },
    });
  } catch (error) {
    return next(error);
  }
};

const updateCollaboratorRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    const collaborators = await collaborationService.addOrUpdateCollaborator(
      req.params.mindMapId,
      req.user,
      { userId: req.params.userId, role }
    );

    return sendSuccess(res, {
      message: 'Collaborator role updated successfully',
      data: { collaborators },
    });
  } catch (error) {
    return next(error);
  }
};

const removeCollaborator = async (req, res, next) => {
  try {
    const collaborators = await collaborationService.removeCollaborator(
      req.params.mindMapId,
      req.user,
      req.params.userId
    );

    return sendSuccess(res, {
      message: 'Collaborator removed successfully',
      data: { collaborators },
    });
  } catch (error) {
    return next(error);
  }
};

const getActivityLogs = async (req, res, next) => {
  try {
    const { logs, meta } = await collaborationService.getMapActivityLogs(
      req.params.mindMapId,
      req.user,
      req.query
    );

    return sendSuccess(res, {
      message: 'Activity logs retrieved',
      data: { logs },
      meta,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/collaboration/:mindMapId/export
 * Streams a MindMap snapshot as NDJSON using Readable + Transform streams.
 */
const exportMindMapStream = async (req, res, next) => {
  try {
    const { mindMap } = await collaborationService.checkMapAccess(
      req.params.mindMapId,
      req.user,
      'viewer'
    );

    const [nodes, connections] = await Promise.all([
      Node.find({ mindMapId: mindMap._id }).sort({ createdAt: 1 }),
      Connection.find({ mindMapId: mindMap._id }).sort({ createdAt: 1 }),
    ]);

    return streamMindMapExport(res, mindMap, nodes, connections, next);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getCollaborators,
  addCollaborator,
  updateCollaboratorRole,
  removeCollaborator,
  getActivityLogs,
  exportMindMapStream,
};
