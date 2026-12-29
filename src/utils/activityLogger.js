const ActivityLog = require('../models/ActivityLog');

/**
 * Records an audit/activity event in MongoDB without failing the primary request
 * if logging encounters a transient error.
 */
const logActivity = async ({ userId, mindMapId = null, action, resourceType, resourceId, details = '' }) => {
  try {
    await ActivityLog.create({
      userId,
      mindMapId,
      action,
      resourceType,
      resourceId,
      details,
    });
  } catch (err) {
    console.warn('ActivityLog write skipped:', err.message);
  }
};

module.exports = { logActivity };
