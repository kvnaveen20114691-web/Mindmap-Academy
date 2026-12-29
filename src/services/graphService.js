const Node = require('../models/Node');
const Connection = require('../models/Connection');
const LearningProgress = require('../models/LearningProgress');
const AppError = require('../utils/AppError');
const {
  buildGraph,
  bfs,
  dfs,
  detectCycle,
  topologicalSort,
  findRelatedConcepts,
} = require('./graphAlgorithms');
const {
  checkNodeDependencies,
  generateLearningSequence,
  PREREQ_EDGE_TYPES,
} = require('./dependencyService');

/**
 * Loads mind map nodes and connections in one round-trip pair.
 */
const loadMapGraphData = async (mindMapId) => {
  const [nodes, connections] = await Promise.all([
    Node.find({ mindMapId }).sort({ createdAt: 1 }),
    Connection.find({ mindMapId }).sort({ createdAt: 1 }),
  ]);
  return { nodes, connections };
};

const formatNodeSummary = (node) => ({
  _id: node._id,
  title: node.title,
  difficulty: node.difficulty,
  category: node.category,
  estimatedMinutes: node.estimatedMinutes,
});

const runBFS = async (mindMapId, startNodeId, { undirected = false } = {}) => {
  const { nodes, connections } = await loadMapGraphData(mindMapId);
  const { nodeMap, adjacency } = buildGraph(nodes, connections, { undirected });

  const start = startNodeId ? startNodeId.toString() : nodes[0]?._id.toString();
  if (!start || !nodeMap.has(start)) {
    throw new AppError('Valid startNodeId not found in this mind map', 404);
  }

  const result = bfs(adjacency, start);
  return {
    algorithm: 'BFS',
    startNode: formatNodeSummary(nodeMap.get(start)),
    visitedCount: result.order.length,
    traversal: result.order.map((id) => ({
      ...formatNodeSummary(nodeMap.get(id)),
      level: result.levels[id],
      parentId: result.parent[id],
    })),
  };
};

const runDFS = async (mindMapId, startNodeId, { undirected = false } = {}) => {
  const { nodes, connections } = await loadMapGraphData(mindMapId);
  const { nodeMap, adjacency } = buildGraph(nodes, connections, { undirected });

  const start = startNodeId ? startNodeId.toString() : nodes[0]?._id.toString();
  if (!start || !nodeMap.has(start)) {
    throw new AppError('Valid startNodeId not found in this mind map', 404);
  }

  const result = dfs(adjacency, start);
  return {
    algorithm: 'DFS',
    startNode: formatNodeSummary(nodeMap.get(start)),
    visitedCount: result.order.length,
    traversal: result.order.map((id) => ({
      ...formatNodeSummary(nodeMap.get(id)),
      discoveryTime: result.discovery[id],
      finishTime: result.finish[id],
    })),
  };
};

const analyzeCycles = async (mindMapId) => {
  const { nodes, connections } = await loadMapGraphData(mindMapId);
  const nodeMap = new Map(nodes.map((n) => [n._id.toString(), n]));
  const { hasCycle, cyclePath } = detectCycle(nodes, connections, PREREQ_EDGE_TYPES);

  return {
    hasCycle,
    isValidDAG: !hasCycle,
    cycleNodes: cyclePath.map((id) => formatNodeSummary(nodeMap.get(id))),
  };
};

const getTopologicalOrder = async (mindMapId) => {
  const { nodes, connections } = await loadMapGraphData(mindMapId);
  const nodeMap = new Map(nodes.map((n) => [n._id.toString(), n]));
  const result = topologicalSort(nodes, connections, PREREQ_EDGE_TYPES);

  if (result.hasCycle) {
    throw new AppError('Topological sort failed: prerequisite graph contains a cycle', 422);
  }

  return {
    totalNodes: result.order.length,
    order: result.order.map((id, index) => ({
      order: index + 1,
      ...formatNodeSummary(nodeMap.get(id)),
    })),
  };
};

const getLearningSequenceForUser = async (mindMapId, userId, targetNodeId = null) => {
  const [{ nodes, connections }, progress] = await Promise.all([
    loadMapGraphData(mindMapId),
    LearningProgress.findOne({ mindMapId, userId }),
  ]);

  const completedNodeIds = progress ? progress.completedNodeIds : [];
  return generateLearningSequence(nodes, connections, targetNodeId, completedNodeIds);
};

const getNodeDependenciesForUser = async (mindMapId, userId, nodeId) => {
  const [{ nodes, connections }, progress] = await Promise.all([
    loadMapGraphData(mindMapId),
    LearningProgress.findOne({ mindMapId, userId }),
  ]);

  const completedNodeIds = progress ? progress.completedNodeIds : [];
  return checkNodeDependencies(nodes, connections, nodeId, completedNodeIds);
};

const discoverRelatedConcepts = async (mindMapId, nodeId, maxDepth = 2) => {
  const { nodes, connections } = await loadMapGraphData(mindMapId);
  const nodeMap = new Map(nodes.map((n) => [n._id.toString(), n]));

  if (!nodeMap.has(nodeId.toString())) {
    throw new AppError('Node not found in this mind map', 404);
  }

  const depth = Math.min(5, Math.max(1, parseInt(maxDepth, 10) || 2));
  const related = findRelatedConcepts(nodes, connections, nodeId, depth);

  return {
    targetNode: formatNodeSummary(nodeMap.get(nodeId.toString())),
    maxDepth: depth,
    relatedConcepts: related.map((item) => ({
      ...formatNodeSummary(nodeMap.get(item.nodeId)),
      distance: item.distance,
      relationshipType: item.relationshipType,
    })),
  };
};

module.exports = {
  runBFS,
  runDFS,
  analyzeCycles,
  getTopologicalOrder,
  getLearningSequenceForUser,
  getNodeDependenciesForUser,
  discoverRelatedConcepts,
};
