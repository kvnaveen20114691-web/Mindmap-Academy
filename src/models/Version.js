const mongoose = require('mongoose');

const versionSchema = new mongoose.Schema({
  mindMapId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MindMap',
    required: [true, 'Mind map ID is required'],
  },
  versionNumber: {
    type: Number,
    required: [true, 'Version number is required'],
    min: [1, 'Version number must be at least 1'],
  },
  changeSummary: {
    type: String,
    trim: true,
    maxlength: [300, 'Change summary cannot exceed 300 characters'],
    default: 'Snapshot saved',
  },
  snapshotData: {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    category: { type: String, default: 'General' },
    nodes: [{ type: mongoose.Schema.Types.Mixed }],
    connections: [{ type: mongoose.Schema.Types.Mixed }],
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'UpdatedBy user ID is required'],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

versionSchema.index({ mindMapId: 1, versionNumber: 1 }, { unique: true });

module.exports = mongoose.model('Version', versionSchema);
