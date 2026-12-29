/**
 * Pure graph algorithms operating on MindMap nodes and connections.
 * Kept independent of Mongoose/Express so every algorithm is easy to unit-test
 * and explain during evaluation.
 */

const DIFFICULTY_RANK = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

/**
 * Builds directed (and optionally undirected) adjacency structures from node and connection lists.
 */
const buildGraph = (nodes, connections, { edgeTypes = null, undirected = false } = {}) => {
  const nodeMap = new Map();
  const adjacency = new Map();
  const reverseAdjacency = new Map();
  const inDegree = new Map();

  for (const node of nodes) {
    const id = node._id.toString();
    nodeMap.set(id, node);
    adjacency.set(id, []);
    reverseAdjacency.set(id, []);
    inDegree.set(id, 0);
  }

  for (const conn of connections) {
    if (edgeTypes && !edgeTypes.includes(conn.relationshipType)) {
      continue;
    }

    const from = conn.sourceNodeId.toString();
    const to = conn.targetNodeId.toString();
    if (!nodeMap.has(from) || !nodeMap.has(to)) {
      continue;
    }

    adjacency.get(from).push({ nodeId: to, relationshipType: conn.relationshipType });
    reverseAdjacency.get(to).push({ nodeId: from, relationshipType: conn.relationshipType });
    inDegree.set(to, (inDegree.get(to) || 0) + 1);

    if (undirected) {
      adjacency.get(to).push({ nodeId: from, relationshipType: conn.relationshipType });
    }
  }

  return { nodeMap, adjacency, reverseAdjacency, inDegree };
};

/**
 * Breadth-First Search (BFS) starting from startNodeId.
 * Returns traversal order, hop distance (level) from start, and parent pointers.
 */
const bfs = (adjacency, startNodeId) => {
  const start = startNodeId.toString();
  if (!adjacency.has(start)) {
    return { order: [], levels: {}, parent: {} };
  }

  const visited = new Set([start]);
  const queue = [start];
  const order = [];
  const levels = { [start]: 0 };
  const parent = { [start]: null };

  while (queue.length > 0) {
    const current = queue.shift();
    order.push(current);

    for (const edge of adjacency.get(current) || []) {
      if (!visited.has(edge.nodeId)) {
        visited.add(edge.nodeId);
        levels[edge.nodeId] = levels[current] + 1;
        parent[edge.nodeId] = current;
        queue.push(edge.nodeId);
      }
    }
  }

  return { order, levels, parent };
};

/**
 * Depth-First Search (DFS) starting from startNodeId.
 * Returns pre-order traversal sequence and discovery/finish timestamps.
 */
const dfs = (adjacency, startNodeId) => {
  const start = startNodeId.toString();
  if (!adjacency.has(start)) {
    return { order: [], discovery: {}, finish: {} };
  }

  const visited = new Set();
  const order = [];
  const discovery = {};
  const finish = {};
  let time = 0;

  const visit = (nodeId) => {
    visited.add(nodeId);
    order.push(nodeId);
    time += 1;
    discovery[nodeId] = time;

    for (const edge of adjacency.get(nodeId) || []) {
      if (!visited.has(edge.nodeId)) {
        visit(edge.nodeId);
      }
    }

    time += 1;
    finish[nodeId] = time;
  };

  visit(start);
  return { order, discovery, finish };
};

/**
 * 3-color DFS cycle detection on directed edges (default: prerequisite edges).
 * Colors: 0 = unvisited, 1 = visiting (in current recursion stack), 2 = visited.
 * Returns { hasCycle, cyclePath }.
 */
const detectCycle = (nodes, connections, edgeTypes = ['prerequisite']) => {
  const { nodeMap, adjacency } = buildGraph(nodes, connections, { edgeTypes });
  const color = new Map();
  const parent = new Map();

  for (const id of nodeMap.keys()) {
    color.set(id, 0);
  }

  let cyclePath = [];

  const dfsVisit = (u) => {
    color.set(u, 1);

    for (const edge of adjacency.get(u) || []) {
      const v = edge.nodeId;
      if (color.get(v) === 1) {
        // Reconstruct the cycle from v -> ... -> u -> v
        const path = [v];
        let curr = u;
        while (curr && curr !== v) {
          path.push(curr);
          curr = parent.get(curr);
        }
        path.push(v);
        cyclePath = path.reverse();
        return true;
      }
      if (color.get(v) === 0) {
        parent.set(v, u);
        if (dfsVisit(v)) {
          return true;
        }
      }
    }

    color.set(u, 2);
    return false;
  };

  for (const id of nodeMap.keys()) {
    if (color.get(id) === 0) {
      if (dfsVisit(id)) {
        return { hasCycle: true, cyclePath };
      }
    }
  }

  return { hasCycle: false, cyclePath: [] };
};

/**
 * Kahn's Topological Sort (BFS with in-degree tracking).
 * Ties among ready nodes are broken by difficulty (beginner -> intermediate -> advanced), then title.
 */
const topologicalSort = (nodes, connections, edgeTypes = ['prerequisite']) => {
  const { nodeMap, adjacency, inDegree } = buildGraph(nodes, connections, { edgeTypes });
  const zeroInDegree = [];

  const compareNodes = (idA, idB) => {
    const a = nodeMap.get(idA);
    const b = nodeMap.get(idB);
    const rankDiff = (DIFFICULTY_RANK[a?.difficulty] || 99) - (DIFFICULTY_RANK[b?.difficulty] || 99);
    if (rankDiff !== 0) return rankDiff;
    return (a?.title || '').localeCompare(b?.title || '');
  };

  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) zeroInDegree.push(id);
  }
  zeroInDegree.sort(compareNodes);

  const order = [];
  while (zeroInDegree.length > 0) {
    const current = zeroInDegree.shift();
    order.push(current);

    for (const edge of adjacency.get(current) || []) {
      const nextDeg = inDegree.get(edge.nodeId) - 1;
      inDegree.set(edge.nodeId, nextDeg);
      if (nextDeg === 0) {
        zeroInDegree.push(edge.nodeId);
        zeroInDegree.sort(compareNodes);
      }
    }
  }

  if (order.length < nodeMap.size) {
    const resolved = new Set(order);
    const unresolvedNodeIds = [...nodeMap.keys()].filter((id) => !resolved.has(id));
    return { hasCycle: true, order: [], unresolvedNodeIds };
  }

  return { hasCycle: false, order, unresolvedNodeIds: [] };
};

/**
 * Finds all direct and transitive prerequisites (ancestors) of targetNodeId.
 */
const findAncestors = (reverseAdjacency, targetNodeId) => {
  const target = targetNodeId.toString();
  const ancestors = new Set();
  const queue = [target];

  while (queue.length > 0) {
    const curr = queue.shift();
    for (const edge of reverseAdjacency.get(curr) || []) {
      if (!ancestors.has(edge.nodeId) && edge.nodeId !== target) {
        ancestors.add(edge.nodeId);
        queue.push(edge.nodeId);
      }
    }
  }

  return ancestors;
};

/**
 * Discovers related concepts within maxDepth hops using undirected BFS across all edge types.
 */
const findRelatedConcepts = (nodes, connections, targetNodeId, maxDepth = 2) => {
  const target = targetNodeId.toString();
  const { adjacency } = buildGraph(nodes, connections, { undirected: true });
  if (!adjacency.has(target)) {
    return [];
  }

  const visited = new Set([target]);
  const queue = [{ nodeId: target, distance: 0, via: null }];
  const related = [];

  while (queue.length > 0) {
    const { nodeId, distance } = queue.shift();
    if (distance >= maxDepth) continue;

    for (const edge of adjacency.get(nodeId) || []) {
      if (!visited.has(edge.nodeId)) {
        visited.add(edge.nodeId);
        const nextDist = distance + 1;
        related.push({
          nodeId: edge.nodeId,
          distance: nextDist,
          relationshipType: edge.relationshipType,
        });
        queue.push({ nodeId: edge.nodeId, distance: nextDist, via: edge.relationshipType });
      }
    }
  }

  return related;
};

module.exports = {
  buildGraph,
  bfs,
  dfs,
  detectCycle,
  topologicalSort,
  findAncestors,
  findRelatedConcepts,
};
