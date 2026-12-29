const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
    },
    mindMapId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MindMap',
      default: null,
    },
    action: {
      type: String,
      required: [true, 'Action is required'],
      enum: [
        'REGISTER',
        'LOGIN',
        'CREATE_MAP',
        'UPDATE_MAP',
        'DELETE_MAP',
        'CREATE_NODE',
        'UPDATE_NODE',
        'DELETE_NODE',
        'CREATE_CONNECTION',
        'DELETE_CONNECTION',
        'SHARE_MAP',
        'REMOVE_COLLABORATOR',
        'ADD_COMMENT',
        'UPLOAD_RESOURCE',
        'DELETE_RESOURCE',
        'CREATE_VERSION',
        'RESTORE_VERSION',
        'COMPLETE_CONCEPT',
        'UNCOMPLETE_CONCEPT',
      ],
    },
    resourceType: {
      type: String,
      required: [true, 'Resource type is required'],
      enum: [
        'User',
        'Subject',
        'MindMap',
        'Node',
        'Connection',
        'Comment',
        'Resource',
        'Version',
        'LearningProgress',
      ],
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Resource ID is required'],
    },
    details: {
      type: String,
      trim: true,
      maxlength: [500, 'Details cannot exceed 500 characters'],
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'activitylogs',
  }
);

activityLogSchema.index({ userId: 1, timestamp: -1 });
activityLogSchema.index({ mindMapId: 1, timestamp: -1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
