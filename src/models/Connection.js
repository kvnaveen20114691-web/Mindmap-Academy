const mongoose = require('mongoose');

const connectionSchema = new mongoose.Schema(
  {
    mindMapId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MindMap',
      required: [true, 'Mind map ID is required'],
      index: true,
    },
    sourceNodeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Node',
      required: [true, 'Source node ID is required'],
    },
    targetNodeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Node',
      required: [true, 'Target node ID is required'],
    },
    relationshipType: {
      type: String,
      enum: ['prerequisite', 'related', 'subtopic', 'builds_on'],
      default: 'prerequisite',
    },
  },
  {
    timestamps: true,
  }
);

// Prevent self-loop connections (a node pointing to itself)
connectionSchema.pre('validate', function () {
  if (this.sourceNodeId && this.targetNodeId && this.sourceNodeId.equals(this.targetNodeId)) {
    this.invalidate('targetNodeId', 'Source node and target node cannot be the same');
  }
});

// Prevent duplicate relationships of the same type between the same two nodes in a map
connectionSchema.index(
  { mindMapId: 1, sourceNodeId: 1, targetNodeId: 1, relationshipType: 1 },
  { unique: true }
);

module.exports = mongoose.model('Connection', connectionSchema);
