const mongoose = require('mongoose');
const Version = require('../models/Version');
const Node = require('../models/Node');
const Connection = require('../models/Connection');
const AppError = require('../utils/AppError');
const { sendSuccess, sendCreated } = require('../utils/apiResponse');
const { checkMapAccess } = require('../services/collaborationService');
const { recalculateMapProgress } = require('../services/analyticsService');
const { logActivity } = require('../utils/activityLogger');

/**
 * POST /api/versions/:mindMapId
 * Saves an immutable point-in-time snapshot of the mind map, its nodes, and connections.
 */
const createVersionSnapshot = async (req, res, next) => {
  try {
    const { mindMap } = await checkMapAccess(req.params.mindMapId, req.user, 'editor');
    const [latestVersion, nodes, connections] = await Promise.all([
      Version.findOne({ mindMapId: mindMap._id }).sort({ versionNumber: -1 }),
      Node.find({ mindMapId: mindMap._id }).lean(),
      Connection.find({ mindMapId: mindMap._id }).lean(),
    ]);

    const nextVersionNumber = latestVersion ? latestVersion.versionNumber + 1 : 1;

    const version = await Version.create({
      mindMapId: mindMap._id,
      versionNumber: nextVersionNumber,
      changeSummary: req.body.changeSummary ? String(req.body.changeSummary).trim() : `Version ${nextVersionNumber}`,
      snapshotData: {
        title: mindMap.title,
        description: mindMap.description,
        category: mindMap.category,
        nodes,
        connections,
      },
      updatedBy: req.user._id,
    });

    await logActivity({
      userId: req.user._id,
      mindMapId: mindMap._id,
      action: 'CREATE_VERSION',
      resourceType: 'Version',
      resourceId: version._id,
      details: `Saved version v${version.versionNumber}: ${version.changeSummary}`,
    });

    return sendCreated(res, {
      message: 'Version snapshot saved successfully',
      data: { version },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/versions/:mindMapId
 */
const getVersionsByMindMap = async (req, res, next) => {
  try {
    await checkMapAccess(req.params.mindMapId, req.user, 'viewer');

    const versions = await Version.find({ mindMapId: req.params.mindMapId })
      .populate('updatedBy', 'name email role')
      .sort({ versionNumber: -1 });

    return sendSuccess(res, {
      message: 'Version history retrieved',
      data: { versions },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/versions/:mindMapId/restore/:versionId
 * Restores nodes and connections from a saved snapshot inside a MongoDB transaction.
 */
const restoreVersion = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { mindMap } = await checkMapAccess(req.params.mindMapId, req.user, 'owner');
    const version = await Version.findOne({
      _id: req.params.versionId,
      mindMapId: mindMap._id,
    });

    if (!version) {
      return next(new AppError('Version snapshot not found for this mind map', 404));
    }

    const { title, description, category, nodes = [], connections = [] } = version.snapshotData;

    await session.withTransaction(async () => {
      mindMap.title = title;
      mindMap.description = description;
      mindMap.category = category;
      await mindMap.save({ session });

      await Node.deleteMany({ mindMapId: mindMap._id }, { session });
      await Connection.deleteMany({ mindMapId: mindMap._id }, { session });

      if (nodes.length > 0) {
        await Node.insertMany(
          nodes.map((n) => ({ ...n, mindMapId: mindMap._id })),
          { session }
        );
      }
      if (connections.length > 0) {
        await Connection.insertMany(
          connections.map((c) => ({ ...c, mindMapId: mindMap._id })),
          { session }
        );
      }
    });

    await recalculateMapProgress(mindMap._id);

    await logActivity({
      userId: req.user._id,
      mindMapId: mindMap._id,
      action: 'RESTORE_VERSION',
      resourceType: 'Version',
      resourceId: version._id,
      details: `Restored mind map to version v${version.versionNumber}`,
    });

    return sendSuccess(res, {
      message: `Mind map restored to version v${version.versionNumber}`,
      data: {
        mindMap,
        restoredNodesCount: nodes.length,
        restoredConnectionsCount: connections.length,
      },
    });
  } catch (error) {
    return next(error);
  } finally {
    await session.endSession();
  }
};

module.exports = {
  createVersionSnapshot,
  getVersionsByMindMap,
  restoreVersion,
};
