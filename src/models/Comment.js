const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
    },
    mindMapId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MindMap',
      required: [true, 'Mind map ID is required'],
    },
    nodeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Node',
      default: null,
    },
    content: {
      type: String,
      required: [true, 'Comment content is required'],
      trim: true,
      minlength: [1, 'Comment cannot be empty'],
      maxlength: [2000, 'Comment cannot exceed 2000 characters'],
    },
  },
  {
    timestamps: true,
  }
);

commentSchema.index({ mindMapId: 1, createdAt: -1 });
commentSchema.index({ mindMapId: 1, nodeId: 1 });

module.exports = mongoose.model('Comment', commentSchema);
