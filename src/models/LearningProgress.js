const mongoose = require('mongoose');

const learningProgressSchema = new mongoose.Schema(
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
    completedNodeIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Node',
      },
    ],
    progressPercentage: {
      type: Number,
      min: [0, 'Progress cannot be less than 0'],
      max: [100, 'Progress cannot exceed 100'],
      default: 0,
    },
    lastActivity: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'learningprogress',
  }
);

// One progress record per user per mind map
learningProgressSchema.index({ userId: 1, mindMapId: 1 }, { unique: true });

module.exports = mongoose.model('LearningProgress', learningProgressSchema);
