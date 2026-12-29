const Resource = require('../models/Resource');
const Node = require('../models/Node');
const AppError = require('../utils/AppError');
const { sendSuccess, sendCreated } = require('../utils/apiResponse');
const { isValidObjectId } = require('../utils/validators');
const { checkMapAccess } = require('../services/collaborationService');
const {
  streamFileDownload,
  deleteFileSafe,
  computeFileChecksum,
  validateFileMagicBytes,
} = require('../services/fileService');
const { logActivity } = require('../utils/activityLogger');

/**
 * POST /api/resources
 * Uploads an educational resource (PDF/image) via Multer and stores metadata in MongoDB.
 */
const uploadResource = async (req, res, next) => {
  try {
    if (!req.file) {
      return next(new AppError('No file uploaded. Attach a PDF or image in the "file" field.', 400));
    }

    const { mindMapId, nodeId, title } = req.body;
    if (!mindMapId || !isValidObjectId(mindMapId)) {
      await deleteFileSafe(req.file.path);
      return next(new AppError('Valid mindMapId is required', 400));
    }

    try {
      await checkMapAccess(mindMapId, req.user, 'editor');
    } catch (accessErr) {
      await deleteFileSafe(req.file.path);
      return next(accessErr);
    }

    if (nodeId) {
      if (!isValidObjectId(nodeId)) {
        await deleteFileSafe(req.file.path);
        return next(new AppError('Invalid nodeId format', 400));
      }
      const node = await Node.findOne({ _id: nodeId, mindMapId });
      if (!node) {
        await deleteFileSafe(req.file.path);
        return next(new AppError('Referenced node not found in this mind map', 404));
      }
    }

    try {
      await validateFileMagicBytes(req.file.path, req.file.mimetype);
    } catch (magicErr) {
      await deleteFileSafe(req.file.path);
      return next(magicErr);
    }

    const checksum = await computeFileChecksum(req.file.path);

    const resource = await Resource.create({
      title: title ? title.trim() : req.file.originalname,
      originalName: req.file.originalname,
      filename: req.file.filename,
      filepath: req.file.path,
      mimeType: req.file.mimetype,
      size: req.file.size,
      ownerId: req.user._id,
      mindMapId,
      nodeId: nodeId || null,
    });

    await logActivity({
      userId: req.user._id,
      mindMapId,
      action: 'UPLOAD_RESOURCE',
      resourceType: 'Resource',
      resourceId: resource._id,
      details: `Uploaded "${resource.originalName}" (${resource.size} bytes)`,
    });

    return sendCreated(res, {
      message: 'Resource uploaded successfully',
      data: {
        resource,
        sha256: checksum,
      },
    });
  } catch (error) {
    if (req.file && req.file.path) {
      await deleteFileSafe(req.file.path).catch(() => {});
    }
    return next(error);
  }
};

/**
 * GET /api/resources/mindmap/:mindMapId
 */
const getResourcesByMindMap = async (req, res, next) => {
  try {
    await checkMapAccess(req.params.mindMapId, req.user, 'viewer');

    const filter = { mindMapId: req.params.mindMapId };
    if (req.query.nodeId) {
      if (!isValidObjectId(req.query.nodeId)) {
        return next(new AppError('Invalid nodeId format', 400));
      }
      filter.nodeId = req.query.nodeId;
    }

    const resources = await Resource.find(filter)
      .populate('ownerId', 'name email role')
      .sort({ createdAt: -1 });

    return sendSuccess(res, {
      message: 'Resources retrieved successfully',
      data: { resources },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/resources/:id/download
 * Streams authorized file download using fs.createReadStream and pipe().
 */
const downloadResource = async (req, res, next) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return next(new AppError('Resource not found', 404));
    }

    await checkMapAccess(resource.mindMapId, req.user, 'viewer');
    return streamFileDownload(res, resource, next);
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/resources/:id
 * Deletes MongoDB metadata and removes the file from disk via fs.promises.unlink.
 */
const deleteResource = async (req, res, next) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return next(new AppError('Resource not found', 404));
    }

    const { effectiveRole } = await checkMapAccess(resource.mindMapId, req.user, 'viewer');
    const isUploader = resource.ownerId.equals(req.user._id);

    if (!isUploader && effectiveRole !== 'owner') {
      return next(
        new AppError('Only the resource uploader or mind map owner can delete this resource', 403)
      );
    }

    await deleteFileSafe(resource.filepath);
    await resource.deleteOne();

    await logActivity({
      userId: req.user._id,
      mindMapId: resource.mindMapId,
      action: 'DELETE_RESOURCE',
      resourceType: 'Resource',
      resourceId: resource._id,
      details: `Deleted resource "${resource.originalName}"`,
    });

    return sendSuccess(res, {
      message: 'Resource deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  uploadResource,
  getResourcesByMindMap,
  downloadResource,
  deleteResource,
};
