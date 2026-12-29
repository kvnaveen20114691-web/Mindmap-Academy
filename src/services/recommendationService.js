const Node = require('../models/Node');
const Connection = require('../models/Connection');
const LearningProgress = require('../models/LearningProgress');
const { buildGraph } = require('./graphAlgorithms');
const { checkNodeDependencies, PREREQ_EDGE_TYPES } = require('./dependencyService');

const DIFFICULTY_RANK = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

/**
 * Rule-based, graph-driven recommendation engine.
 * Combines user's completed concepts with Member 3's prerequisite graph to:
 * 1. Recommend next concepts whose prerequisites are all satisfied (prioritizing
 *    foundational concepts that unlock the most downstream topics).
 * 2. Identify locked concepts along with their exact missing prerequisites.
 */
const getRecommendationsForMap = async (userId, mindMapId) => {
  const [nodes, connections, progress] = await Promise.all([
    Node.find({ mindMapId }).sort({ createdAt: 1 }),
    Connection.find({ mindMapId }).sort({ createdAt: 1 }),
    LearningProgress.findOne({ userId, mindMapId }),
  ]);

  const completedNodeIds = progress ? progress.completedNodeIds : [];
  const completedSet = new Set(completedNodeIds.map((id) => id.toString()));

  const { adjacency } = buildGraph(nodes, connections, {
    edgeTypes: PREREQ_EDGE_TYPES,
  });

  const readyToStudy = [];
  const blockedConcepts = [];

  for (const node of nodes) {
    const idStr = node._id.toString();
    if (completedSet.has(idStr)) {
      continue;
    }

    const depInfo = checkNodeDependencies(nodes, connections, node._id, completedNodeIds);
    const unlocksCount = (adjacency.get(idStr) || []).length;

    if (depInfo.isReady) {
      readyToStudy.push({
        node: {
          _id: node._id,
          title: node.title,
          difficulty: node.difficulty,
          category: node.category,
          estimatedMinutes: node.estimatedMinutes,
        },
        unlocksDownstreamCount: unlocksCount,
        reason:
          unlocksCount > 0
            ? `All prerequisites completed; unlocks ${unlocksCount} downstream concept(s)`
            : 'All prerequisites completed; ready to learn',
      });
    } else {
      blockedConcepts.push({
        node: {
          _id: node._id,
          title: node.title,
          difficulty: node.difficulty,
          category: node.category,
          estimatedMinutes: node.estimatedMinutes,
        },
        missingPrerequisites: depInfo.missingPrerequisites,
      });
    }
  }

  // Sort ready concepts: highest downstream unlock impact first, then easier difficulty
  readyToStudy.sort((a, b) => {
    if (b.unlocksDownstreamCount !== a.unlocksDownstreamCount) {
      return b.unlocksDownstreamCount - a.unlocksDownstreamCount;
    }
    return (DIFFICULTY_RANK[a.node.difficulty] || 99) - (DIFFICULTY_RANK[b.node.difficulty] || 99);
  });

  const totalConcepts = nodes.length;
  const completedCount = completedSet.size;
  const progressPercentage =
    totalConcepts === 0 ? 0 : Math.min(100, Math.round((completedCount / totalConcepts) * 100));

  return {
    mindMapId,
    totalConcepts,
    completedCount,
    progressPercentage,
    recommendedNext: readyToStudy,
    blockedConcepts,
  };
};

module.exports = {
  getRecommendationsForMap,
};
