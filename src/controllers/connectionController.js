const Connection = require('../models/Connection');
const Node = require('../models/Node');
const AppError = require('../utils/AppError');
const { sendSuccess, sendCreated } = require('../utils/apiResponse');
const { isValidObjectId } = require('../utils/validators');
const { checkMapAccess } = require('../services/collaborationService');
const { validateCandidateConnection } = require('../services/dependencyService');
const { logActivity } = require('../utils/activityLogger');

/**
 * POST /api/connections
 * Creates a typed directed relationship between two nodes in the same mind map.
 */
const createConnection = async (req, res, next) => {
  try {
    const { mindMapId, sourceNodeId, targetNodeId, relationshipType } = req.body;

    if (!mindMapId || !sourceNodeId || !targetNodeId) {
      return next(new AppError('mindMapId, sourceNodeId, and targetNodeId are required', 422));
    }
    if (!isValidObjectId(mindMapId) || !isValidObjectId(sourceNodeId) || !isValidObjectId(targetNodeId)) {
      return next(new AppError('Invalid ObjectId format for mindMapId, sourceNodeId, or targetNodeId', 400));
    }

    await checkMapAccess(mindMapId, req.user, 'editor');

    const [sourceNode, targetNode] = await Promise.all([
      Node.findById(sourceNodeId),
      Node.findById(targetNodeId),
    ]);

    if (!sourceNode || !targetNode) {
      return next(new AppError('Source or target node not found', 404));
    }

    if (!sourceNode.mindMapId.equals(mindMapId) || !targetNode.mindMapId.equals(mindMapId)) {
      return next(new AppError('Both nodes must belong to the specified mind map', 400));
    }

    const relType = relationshipType || 'prerequisite';
    await validateCandidateConnection(mindMapId, sourceNodeId, targetNodeId, relType);

    const connection = await Connection.create({
      mindMapId,
      sourceNodeId,
      targetNodeId,
      relationshipType: relType,
    });

    await logActivity({
      userId: req.user._id,
      mindMapId,
      action: 'CREATE_CONNECTION',
      resourceType: 'Connection',
      resourceId: connection._id,
      details: `Connected "${sourceNode.title}" -> "${targetNode.title}" (${connection.relationshipType})`,
    });

    return sendCreated(res, {
      message: 'Connection created successfully',
      data: { connection },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/connections/mindmap/:mindMapId
 */
const getConnectionsByMindMap = async (req, res, next) => {
  try {
    await checkMapAccess(req.params.mindMapId, req.user, 'viewer');

    const filter = { mindMapId: req.params.mindMapId };
    if (
      req.query.relationshipType &&
      ['prerequisite', 'related', 'subtopic', 'builds_on'].includes(req.query.relationshipType)
    ) {
      filter.relationshipType = req.query.relationshipType;
    }

    const connections = await Connection.find(filter)
      .populate('sourceNodeId', 'title difficulty')
      .populate('targetNodeId', 'title difficulty')
      .sort({ createdAt: 1 });

    return sendSuccess(res, {
      message: 'Connections retrieved successfully',
      data: { connections },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/connections/:id
 */
const deleteConnection = async (req, res, next) => {
  try {
    const connection = await Connection.findById(req.params.id);
    if (!connection) {
      return next(new AppError('Connection not found', 404));
    }

    await checkMapAccess(connection.mindMapId, req.user, 'editor');

    await connection.deleteOne();

    await logActivity({
      userId: req.user._id,
      mindMapId: connection.mindMapId,
      action: 'DELETE_CONNECTION',
      resourceType: 'Connection',
      resourceId: connection._id,
      details: 'Removed concept connection',
    });

    return sendSuccess(res, {
      message: 'Connection deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createConnection,
  getConnectionsByMindMap,
  deleteConnection,
};
