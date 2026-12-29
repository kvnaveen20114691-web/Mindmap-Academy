const MindMap = require('../models/MindMap');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const { sanitizePagination } = require('../utils/validators');
const { logActivity } = require('../utils/activityLogger');

const ROLE_RANK = {
  viewer: 1,
  editor: 2,
  owner: 3,
};

/**
 * Resolves a user's effective role on a MindMap ('owner' | 'editor' | 'viewer' | null)
 * and enforces the required minimum permission level.
 */
const checkMapAccess = async (mindMapId, user, requiredRole = 'viewer') => {
  const mindMap = await MindMap.findById(mindMapId);
  if (!mindMap) {
    throw new AppError('Mind map not found', 404);
  }

  let effectiveRole = null;

  if (user.role === 'admin' || mindMap.ownerId.equals(user._id)) {
    effectiveRole = 'owner';
  } else {
    const collab = mindMap.collaborators.find((c) => c.userId.equals(user._id));
    if (collab) {
      effectiveRole = collab.role;
    } else if (mindMap.visibility === 'public') {
      effectiveRole = 'viewer';
    }
  }

  if (!effectiveRole || ROLE_RANK[effectiveRole] < ROLE_RANK[requiredRole]) {
    throw new AppError(
      `Access denied. ${requiredRole} permission required for this mind map.`,
      403
    );
  }

  return { mindMap, effectiveRole };
};

const addOrUpdateCollaborator = async (mindMapId, actorUser, { userId, email, role = 'viewer' }) => {
  if (!['viewer', 'editor'].includes(role)) {
    throw new AppError('Collaborator role must be viewer or editor', 422);
  }

  const { mindMap } = await checkMapAccess(mindMapId, actorUser, 'owner');

  let targetUser = null;
  if (userId) {
    targetUser = await User.findById(userId).select('_id name email role accountStatus');
  } else if (email) {
    targetUser = await User.findOne({ email: email.trim().toLowerCase() }).select(
      '_id name email role accountStatus'
    );
  }

  if (!targetUser) {
    throw new AppError('Target collaborator user not found', 404);
  }

  if (mindMap.ownerId.equals(targetUser._id)) {
    throw new AppError('Mind map owner already has full owner permissions', 400);
  }

  const existing = mindMap.collaborators.find((c) => c.userId.equals(targetUser._id));
  if (existing) {
    existing.role = role;
    existing.invitedBy = actorUser._id;
  } else {
    mindMap.collaborators.push({
      userId: targetUser._id,
      role,
      invitedBy: actorUser._id,
    });
  }

  if (mindMap.visibility === 'private') {
    mindMap.visibility = 'shared';
  }

  await mindMap.save();
  await mindMap.populate('collaborators.userId', 'name email role');

  await logActivity({
    userId: actorUser._id,
    mindMapId: mindMap._id,
    action: 'SHARE_MAP',
    resourceType: 'MindMap',
    resourceId: mindMap._id,
    details: `Granted ${role} access to ${targetUser.email}`,
  });

  return mindMap.collaborators;
};

const removeCollaborator = async (mindMapId, actorUser, collaboratorUserId) => {
  const { mindMap } = await checkMapAccess(mindMapId, actorUser, 'owner');

  const initialCount = mindMap.collaborators.length;
  mindMap.collaborators = mindMap.collaborators.filter(
    (c) => !c.userId.equals(collaboratorUserId)
  );

  if (mindMap.collaborators.length === initialCount) {
    throw new AppError('Collaborator not found on this mind map', 404);
  }

  await mindMap.save();

  await logActivity({
    userId: actorUser._id,
    mindMapId: mindMap._id,
    action: 'REMOVE_COLLABORATOR',
    resourceType: 'MindMap',
    resourceId: mindMap._id,
    details: `Removed collaborator ${collaboratorUserId}`,
  });

  return mindMap.collaborators;
};

const listCollaborators = async (mindMapId, actorUser) => {
  const { mindMap } = await checkMapAccess(mindMapId, actorUser, 'viewer');
  await mindMap.populate([
    { path: 'ownerId', select: 'name email role' },
    { path: 'collaborators.userId', select: 'name email role' },
  ]);

  return {
    owner: mindMap.ownerId,
    visibility: mindMap.visibility,
    collaborators: mindMap.collaborators,
  };
};

const getMapActivityLogs = async (mindMapId, actorUser, query) => {
  await checkMapAccess(mindMapId, actorUser, 'viewer');
  const { page, limit, skip } = sanitizePagination(query);

  const [logs, total] = await Promise.all([
    ActivityLog.find({ mindMapId })
      .populate('userId', 'name email role')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit),
    ActivityLog.countDocuments({ mindMapId }),
  ]);

  return {
    logs,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

module.exports = {
  checkMapAccess,
  ROLE_RANK,
  addOrUpdateCollaborator,
  removeCollaborator,
  listCollaborators,
  getMapActivityLogs,
};
