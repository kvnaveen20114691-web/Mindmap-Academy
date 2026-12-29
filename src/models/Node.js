const mongoose = require('mongoose');

const nodeSchema = new mongoose.Schema(
  {
    mindMapId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MindMap',
      required: [true, 'Mind map ID is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Node title is required'],
      trim: true,
      minlength: [1, 'Node title cannot be empty'],
      maxlength: [150, 'Node title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
      default: '',
    },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'beginner',
    },
    category: {
      type: String,
      trim: true,
      maxlength: [80, 'Category cannot exceed 80 characters'],
      default: 'Concept',
    },
    estimatedMinutes: {
      type: Number,
      min: [1, 'Estimated minutes must be at least 1'],
      max: [10000, 'Estimated minutes cannot exceed 10000'],
      default: 30,
    },
    position: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
    },
    color: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

nodeSchema.index({ mindMapId: 1, title: 1 });

module.exports = mongoose.model('Node', nodeSchema);
