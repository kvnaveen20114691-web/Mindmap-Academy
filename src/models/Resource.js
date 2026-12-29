const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Resource title is required'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    originalName: {
      type: String,
      required: [true, 'Original filename is required'],
    },
    filename: {
      type: String,
      required: [true, 'Stored filename is required'],
    },
    filepath: {
      type: String,
      required: [true, 'File path is required'],
    },
    mimeType: {
      type: String,
      required: [true, 'MIME type is required'],
    },
    size: {
      type: Number,
      required: [true, 'File size is required'],
      min: [0, 'File size cannot be negative'],
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner ID is required'],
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
  },
  {
    timestamps: true,
  }
);

resourceSchema.index({ mindMapId: 1, createdAt: -1 });
resourceSchema.index({ nodeId: 1 });

module.exports = mongoose.model('Resource', resourceSchema);
