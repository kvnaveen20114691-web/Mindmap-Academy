const Comment = require('../models/Comment');
const Node = require('../models/Node');
const AppError = require('../utils/AppError');
const { sendSuccess, sendCreated } = require('../utils/apiResponse');
const { isValidObjectId, sanitizePagination } = require('../utils/validators');
const { checkMapAccess } = require('../services/collaborationService');
const { logActivity } = require('../utils/activityLogger');

/**
 * POST /api/comments
 * Any user with viewer+ access can comment on a mind map or a specific node.
 */
const createComment = async (req, res, next) => {
  try {
    const { mindMapId, nodeId, content } = req.body;

    if (!mindMapId || !content || !content.trim()) {
      return next(new AppError('mindMapId and comment content are required', 422));
    }
    if (!isValidObjectId(mindMapId)) {
      return next(new AppError('Invalid mindMapId format', 400));
    }

    await checkMapAccess(mindMapId, req.user, 'viewer');

    if (nodeId) {
      if (!isValidObjectId(nodeId)) {
        return next(new AppError('Invalid nodeId format', 400));
      }
      const node = await Node.findOne({ _id: nodeId, mindMapId });
      if (!node) {
        return next(new AppError('Referenced node not found in this mind map', 404));
      }
    }

    const comment = await Comment.create({
      userId: req.user._id,
      mindMapId,
      nodeId: nodeId || null,
      content: content.trim(),
    });

    await comment.populate('userId', 'name email role');

    await logActivity({
      userId: req.user._id,
      mindMapId,
      action: 'ADD_COMMENT',
      resourceType: 'Comment',
      resourceId: comment._id,
      details: nodeId ? 'Commented on concept node' : 'Commented on mind map',
    });

    return sendCreated(res, {
      message: 'Comment added successfully',
      data: { comment },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/comments/mindmap/:mindMapId
 */
const getCommentsByMindMap = async (req, res, next) => {
  try {
    await checkMapAccess(req.params.mindMapId, req.user, 'viewer');
    const { page, limit, skip } = sanitizePagination(req.query);

    const filter = { mindMapId: req.params.mindMapId };
    if (req.query.nodeId) {
      if (!isValidObjectId(req.query.nodeId)) {
        return next(new AppError('Invalid nodeId format', 400));
      }
      filter.nodeId = req.query.nodeId;
    }

    const [comments, total] = await Promise.all([
      Comment.find(filter)
        .populate('userId', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Comment.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Comments retrieved successfully',
      data: { comments },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/comments/:id
 * Allowed for the comment author, the mind map owner, or an admin.
 */
const deleteComment = async (req, res, next) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      return next(new AppError('Comment not found', 404));
    }

    const { effectiveRole } = await checkMapAccess(comment.mindMapId, req.user, 'viewer');
    const isAuthor = comment.userId.equals(req.user._id);

    if (!isAuthor && effectiveRole !== 'owner') {
      return next(new AppError('Only the comment author or map owner can delete this comment', 403));
    }

    await comment.deleteOne();

    return sendSuccess(res, {
      message: 'Comment deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createComment,
  getCommentsByMindMap,
  deleteComment,
};
