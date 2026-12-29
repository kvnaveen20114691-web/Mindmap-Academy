const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const http = require('node:http');

require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Subject = require('../models/Subject');
const MindMap = require('../models/MindMap');
const Node = require('../models/Node');
const Connection = require('../models/Connection');
const ActivityLog = require('../models/ActivityLog');
const {
  buildGraph,
  bfs,
  dfs,
  detectCycle,
  topologicalSort,
  findRelatedConcepts,
} = require('../services/graphAlgorithms');

describe('Phase 7A: Pure Graph Algorithms (Unit Tests)', () => {
  const nodes = [
    { _id: 'n1', title: 'Vectors', difficulty: 'beginner' },
    { _id: 'n2', title: 'Matrices', difficulty: 'beginner' },
    { _id: 'n3', title: 'Eigenvalues', difficulty: 'intermediate' },
    { _id: 'n4', title: 'Superposition', difficulty: 'intermediate' },
    { _id: 'n5', title: 'Quantum Ethics', difficulty: 'beginner' }, // Disconnected
  ];

  const dagConnections = [
    { sourceNodeId: 'n1', targetNodeId: 'n2', relationshipType: 'prerequisite' },
    { sourceNodeId: 'n2', targetNodeId: 'n3', relationshipType: 'prerequisite' },
    { sourceNodeId: 'n3', targetNodeId: 'n4', relationshipType: 'prerequisite' },
    { sourceNodeId: 'n1', targetNodeId: 'n4', relationshipType: 'related' },
  ];

  it('computes BFS traversal and hop levels accurately', () => {
    const { adjacency } = buildGraph(nodes, dagConnections);
    const res = bfs(adjacency, 'n1');
    assert.deepEqual(res.order, ['n1', 'n2', 'n4', 'n3']);
    assert.equal(res.levels.n1, 0);
    assert.equal(res.levels.n2, 1);
    assert.equal(res.levels.n4, 1);
    assert.equal(res.levels.n3, 2);
  });

  it('computes DFS traversal with discovery and finish times', () => {
    const { adjacency } = buildGraph(nodes, dagConnections);
    const res = dfs(adjacency, 'n1');
    assert.equal(res.order[0], 'n1');
    assert.equal(res.order.length, 4); // n5 is disconnected
    assert.ok(res.discovery.n1 < res.finish.n1);
  });

  it('detects cycles and reports no cycle on a valid DAG', () => {
    const clean = detectCycle(nodes, dagConnections, ['prerequisite']);
    assert.equal(clean.hasCycle, false);

    const cyclicEdges = [
      ...dagConnections,
      { sourceNodeId: 'n4', targetNodeId: 'n1', relationshipType: 'prerequisite' },
    ];
    const cyclic = detectCycle(nodes, cyclicEdges, ['prerequisite']);
    assert.equal(cyclic.hasCycle, true);
    assert.ok(cyclic.cyclePath.length >= 4);
    assert.equal(cyclic.cyclePath[0], cyclic.cyclePath[cyclic.cyclePath.length - 1]);
  });

  it('performs topological sort including disconnected nodes', () => {
    const topo = topologicalSort(nodes, dagConnections, ['prerequisite']);
    assert.equal(topo.hasCycle, false);
    assert.equal(topo.order.length, 5);
    assert.ok(topo.order.indexOf('n1') < topo.order.indexOf('n2'));
    assert.ok(topo.order.indexOf('n2') < topo.order.indexOf('n3'));
    assert.ok(topo.order.indexOf('n3') < topo.order.indexOf('n4'));
  });

  it('discovers related concepts within maxDepth hops', () => {
    const related = findRelatedConcepts(nodes, dagConnections, 'n1', 1);
    const relatedIds = related.map((r) => r.nodeId);
    assert.ok(relatedIds.includes('n2'));
    assert.ok(relatedIds.includes('n4'));
    assert.ok(!relatedIds.includes('n3'));
  });
});

describe('Phase 7B: Knowledge Graph Engine API', () => {
  let server;
  let baseUrl;
  let token;
  let userId;
  let subjectId;
  let mindMapId;
  const nodeIds = {};

  const request = async (method, urlPath, body) => {
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, data: await res.json() };
  };

  before(async () => {
    await connectDB();
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    const stamp = Date.now();
    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Prof. Feynman',
        email: `graph_${stamp}@mindmap.edu`,
        password: 'Password123',
        role: 'student',
      }),
    }).then((r) => r.json());
    token = reg.data.token;
    userId = reg.data.user._id;
    await User.findByIdAndUpdate(userId, { role: 'teacher' });

    const sub = await request('POST', '/api/subjects', {
      name: `Quantum Graph ${stamp}`,
      category: 'Physics',
    });
    subjectId = sub.data.data.subject._id;

    const map = await request('POST', '/api/mindmaps', {
      title: 'Quantum Algorithms Map',
      subjectId,
    });
    mindMapId = map.data.data.mindMap._id;

    for (const [key, title, difficulty] of [
      ['vectors', 'Vectors', 'beginner'],
      ['matrices', 'Matrices', 'beginner'],
      ['superposition', 'Superposition', 'intermediate'],
      ['shor', "Shor's Algorithm", 'advanced'],
      ['isolated', 'Quantum History', 'beginner'],
    ]) {
      const n = await request('POST', '/api/nodes', { mindMapId, title, difficulty });
      nodeIds[key] = n.data.data.node._id;
    }

    await request('POST', '/api/connections', {
      mindMapId,
      sourceNodeId: nodeIds.vectors,
      targetNodeId: nodeIds.matrices,
      relationshipType: 'prerequisite',
    });
    await request('POST', '/api/connections', {
      mindMapId,
      sourceNodeId: nodeIds.matrices,
      targetNodeId: nodeIds.superposition,
      relationshipType: 'prerequisite',
    });
    await request('POST', '/api/connections', {
      mindMapId,
      sourceNodeId: nodeIds.superposition,
      targetNodeId: nodeIds.shor,
      relationshipType: 'prerequisite',
    });
  });

  after(async () => {
    if (mindMapId) {
      await Connection.deleteMany({ mindMapId });
      await Node.deleteMany({ mindMapId });
      await MindMap.findByIdAndDelete(mindMapId);
    }
    if (subjectId) await Subject.findByIdAndDelete(subjectId);
    if (userId) {
      await ActivityLog.deleteMany({ userId });
      await User.findByIdAndDelete(userId);
    }
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  });

  it('prevents circular prerequisite connection creation (422)', async () => {
    const res = await request('POST', '/api/connections', {
      mindMapId,
      sourceNodeId: nodeIds.shor,
      targetNodeId: nodeIds.vectors,
      relationshipType: 'prerequisite',
    });
    assert.equal(res.status, 422);
    assert.match(res.data.message, /circular dependency/i);
  });

  it('runs BFS, DFS, cycle check, and topological sort endpoints (200)', async () => {
    const [bfsRes, dfsRes, cycleRes, topoRes] = await Promise.all([
      request('GET', `/api/graph/${mindMapId}/bfs?startNodeId=${nodeIds.vectors}`),
      request('GET', `/api/graph/${mindMapId}/dfs?startNodeId=${nodeIds.vectors}`),
      request('GET', `/api/graph/${mindMapId}/cycles`),
      request('GET', `/api/graph/${mindMapId}/topological-sort`),
    ]);

    assert.equal(bfsRes.status, 200);
    assert.equal(bfsRes.data.data.visitedCount, 4);

    assert.equal(dfsRes.status, 200);
    assert.equal(dfsRes.data.data.visitedCount, 4);

    assert.equal(cycleRes.status, 200);
    assert.equal(cycleRes.data.data.isValidDAG, true);

    assert.equal(topoRes.status, 200);
    assert.equal(topoRes.data.data.totalNodes, 5);
  });

  it('generates targeted learning sequence and dependency check for Shor Algorithm (200)', async () => {
    const seqRes = await request(
      'GET',
      `/api/graph/${mindMapId}/learning-sequence?targetNodeId=${nodeIds.shor}`
    );
    assert.equal(seqRes.status, 200);
    const titles = seqRes.data.data.sequence.map((s) => s.node.title);
    assert.deepEqual(titles, ['Vectors', 'Matrices', 'Superposition', "Shor's Algorithm"]);
    assert.equal(seqRes.data.data.sequence[0].status, 'ready');
    assert.equal(seqRes.data.data.sequence[3].status, 'locked');

    const depRes = await request('GET', `/api/graph/${mindMapId}/dependencies/${nodeIds.shor}`);
    assert.equal(depRes.status, 200);
    assert.equal(depRes.data.data.isReady, false);
    assert.equal(depRes.data.data.missingPrerequisites.length, 3);
  });
});
