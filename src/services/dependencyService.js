const Node = require('../models/Node');
const Connection = require('../models/Connection');
const AppError = require('../utils/AppError');
const {
  buildGraph,
  detectCycle,
  topologicalSort,
  findAncestors,
} = require('./graphAlgorithms');

const PREREQ_EDGE_TYPES = ['prerequisite'];

/**
 * Validates whether adding a candidate connection would introduce a prerequisite cycle.
 */
const validateCandidateConnection = async (mindMapId, sourceNodeId, targetNodeId, relationshipType) => {
  if (!PREREQ_EDGE_TYPES.includes(relationshipType)) {
    return { valid: true, cyclePath: [] };
  }

  const [nodes, connections] = await Promise.all([
    Node.find({ mindMapId }).select('_id title difficulty'),
    Connection.find({ mindMapId, relationshipType: { $in: PREREQ_EDGE_TYPES } }).select(
      'sourceNodeId targetNodeId relationshipType'
    ),
  ]);

  const simulatedConnections = [
    ...connections,
    { sourceNodeId, targetNodeId, relationshipType },
  ];

  const { hasCycle, cyclePath } = detectCycle(nodes, simulatedConnections, PREREQ_EDGE_TYPES);
  if (hasCycle) {
    const titleMap = new Map(nodes.map((n) => [n._id.toString(), n.title]));
    const readableCycle = cyclePath.map((id) => titleMap.get(id) || id).join(' -> ');
    throw new AppError(
      `Adding this prerequisite creates a circular dependency: ${readableCycle}`,
      422
    );
  }

  return { valid: true, cyclePath: [] };
};

/**
 * Checks direct and transitive prerequisites for a specific target node against completedNodeIds.
 */
const checkNodeDependencies = (nodes, connections, targetNodeId, completedNodeIds = []) => {
  const target = targetNodeId.toString();
  const completedSet = new Set(completedNodeIds.map((id) => id.toString()));
  const { nodeMap, reverseAdjacency } = buildGraph(nodes, connections, {
    edgeTypes: PREREQ_EDGE_TYPES,
  });

  if (!nodeMap.has(target)) {
    throw new AppError('Target node not found in this mind map', 404);
  }

  const directPrereqIds = (reverseAdjacency.get(target) || []).map((e) => e.nodeId);
  const allAncestorIds = findAncestors(reverseAdjacency, target);

  // Order all prerequisites topologically so learners see what to study first
  const subNodes = [...allAncestorIds].map((id) => nodeMap.get(id)).filter(Boolean);
  const subConnections = connections.filter(
    (c) =>
      PREREQ_EDGE_TYPES.includes(c.relationshipType) &&
      allAncestorIds.has(c.sourceNodeId.toString()) &&
      allAncestorIds.has(c.targetNodeId.toString())
  );
  const topo = topologicalSort(subNodes, subConnections, PREREQ_EDGE_TYPES);
  const orderedIds = topo.hasCycle ? [...allAncestorIds] : topo.order;

  const toSummary = (id) => {
    const n = nodeMap.get(id);
    return {
      _id: n._id,
      title: n.title,
      difficulty: n.difficulty,
      estimatedMinutes: n.estimatedMinutes,
      completed: completedSet.has(id),
    };
  };

  const directPrerequisites = directPrereqIds.map(toSummary);
  const allPrerequisites = orderedIds.map(toSummary);
  const missingPrerequisites = allPrerequisites.filter((p) => !p.completed);

  return {
    targetNode: toSummary(target),
    isReady: missingPrerequisites.length === 0,
    directPrerequisites,
    allPrerequisites,
    missingPrerequisites,
  };
};

/**
 * Generates an ordered learning sequence for either a target concept (its prerequisite subgraph)
 * or the entire mind map.
 */
const generateLearningSequence = (nodes, connections, targetNodeId = null, completedNodeIds = []) => {
  const completedSet = new Set(completedNodeIds.map((id) => id.toString()));
  const { nodeMap, reverseAdjacency } = buildGraph(nodes, connections, {
    edgeTypes: PREREQ_EDGE_TYPES,
  });

  let scopeNodes = nodes;
  let scopeConnections = connections.filter((c) => PREREQ_EDGE_TYPES.includes(c.relationshipType));

  if (targetNodeId) {
    const target = targetNodeId.toString();
    if (!nodeMap.has(target)) {
      throw new AppError('Target node not found in this mind map', 404);
    }

    const ancestorIds = findAncestors(reverseAdjacency, target);
    const scopeIds = new Set([...ancestorIds, target]);

    scopeNodes = [...scopeIds].map((id) => nodeMap.get(id)).filter(Boolean);
    scopeConnections = scopeConnections.filter(
      (c) => scopeIds.has(c.sourceNodeId.toString()) && scopeIds.has(c.targetNodeId.toString())
    );
  }

  const topo = topologicalSort(scopeNodes, scopeConnections, PREREQ_EDGE_TYPES);
  if (topo.hasCycle) {
    throw new AppError(
      'Cannot generate learning sequence because prerequisite connections contain a cycle',
      422
    );
  }

  let totalEstimatedMinutes = 0;
  let remainingEstimatedMinutes = 0;

  const sequence = topo.order.map((nodeId, idx) => {
    const node = nodeMap.get(nodeId);
    const allPrereqs = findAncestors(reverseAdjacency, nodeId);
    const missingPrereqsCount = [...allPrereqs].filter((pid) => !completedSet.has(pid)).length;
    const isCompleted = completedSet.has(nodeId);

    let status = 'locked';
    if (isCompleted) {
      status = 'completed';
    } else if (missingPrereqsCount === 0) {
      status = 'ready';
    }

    const mins = node.estimatedMinutes || 30;
    totalEstimatedMinutes += mins;
    if (!isCompleted) remainingEstimatedMinutes += mins;

    return {
      step: idx + 1,
      node: {
        _id: node._id,
        title: node.title,
        difficulty: node.difficulty,
        category: node.category,
        estimatedMinutes: mins,
      },
      status,
      missingPrerequisitesCount: missingPrereqsCount,
    };
  });

  return {
    totalSteps: sequence.length,
    totalEstimatedMinutes,
    remainingEstimatedMinutes,
    sequence,
  };
};

module.exports = {
  validateCandidateConnection,
  checkNodeDependencies,
  generateLearningSequence,
  PREREQ_EDGE_TYPES,
};
