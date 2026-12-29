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

let server;
let baseUrl;
let teacherToken;
let teacherId;
let studentToken;
let studentId;
let subjectId;
let mindMapId;
let nodeAId;
let nodeBId;
let connectionId;

const request = async (method, urlPath, { body, token } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();
  return { status: res.status, data };
};

describe('Phase 6: Mind Map, Subject, Node & Connection API', () => {
  before(async () => {
    await connectDB();
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const stamp = Date.now();
    const teacherRes = await request('POST', '/api/auth/register', {
      body: {
        name: 'Prof. Dirac',
        email: `teacher_${stamp}@mindmap.edu`,
        password: 'Password123',
        role: 'student',
      },
    });
    teacherToken = teacherRes.data.data.token;
    teacherId = teacherRes.data.data.user._id;
    await User.findByIdAndUpdate(teacherId, { role: 'teacher' });

    const studentRes = await request('POST', '/api/auth/register', {
      body: {
        name: 'Bob Student',
        email: `student_${stamp}@mindmap.edu`,
        password: 'Password123',
        role: 'student',
      },
    });
    studentToken = studentRes.data.data.token;
    studentId = studentRes.data.data.user._id;
  });

  after(async () => {
    if (mindMapId) {
      await Connection.deleteMany({ mindMapId });
      await Node.deleteMany({ mindMapId });
      await MindMap.findByIdAndDelete(mindMapId);
    }
    if (subjectId) await Subject.findByIdAndDelete(subjectId);
    const userIds = [teacherId, studentId].filter(Boolean);
    if (userIds.length > 0) {
      await ActivityLog.deleteMany({ userId: { $in: userIds } });
      await User.deleteMany({ _id: { $in: userIds } });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('forbids student from creating a subject (403) and allows teacher (201)', async () => {
    const subName = `Quantum Computing ${Date.now()}`;
    const forbidden = await request('POST', '/api/subjects', {
      token: studentToken,
      body: { name: subName, category: 'Physics' },
    });
    assert.equal(forbidden.status, 403);

    const created = await request('POST', '/api/subjects', {
      token: teacherToken,
      body: { name: subName, category: 'Physics', description: 'Quantum info & algorithms' },
    });
    assert.equal(created.status, 201);
    subjectId = created.data.data.subject._id;
  });

  it('creates a private mind map, nodes, and a prerequisite connection (201)', async () => {
    const mapRes = await request('POST', '/api/mindmaps', {
      token: teacherToken,
      body: {
        title: 'Quantum Computing Roadmap',
        description: 'From linear algebra to Shor algorithm',
        subjectId,
        visibility: 'private',
      },
    });
    assert.equal(mapRes.status, 201);
    mindMapId = mapRes.data.data.mindMap._id;

    const n1 = await request('POST', '/api/nodes', {
      token: teacherToken,
      body: { mindMapId, title: 'Linear Algebra', difficulty: 'beginner', estimatedMinutes: 60 },
    });
    const n2 = await request('POST', '/api/nodes', {
      token: teacherToken,
      body: { mindMapId, title: 'Quantum Superposition', difficulty: 'intermediate', estimatedMinutes: 45 },
    });
    assert.equal(n1.status, 201);
    assert.equal(n2.status, 201);
    nodeAId = n1.data.data.node._id;
    nodeBId = n2.data.data.node._id;

    const connRes = await request('POST', '/api/connections', {
      token: teacherToken,
      body: {
        mindMapId,
        sourceNodeId: nodeAId,
        targetNodeId: nodeBId,
        relationshipType: 'prerequisite',
      },
    });
    assert.equal(connRes.status, 201);
    connectionId = connRes.data.data.connection._id;
  });

  it('rejects self-loop (422) and duplicate connection (409)', async () => {
    const selfLoop = await request('POST', '/api/connections', {
      token: teacherToken,
      body: {
        mindMapId,
        sourceNodeId: nodeAId,
        targetNodeId: nodeAId,
        relationshipType: 'prerequisite',
      },
    });
    assert.equal(selfLoop.status, 422);

    const dup = await request('POST', '/api/connections', {
      token: teacherToken,
      body: {
        mindMapId,
        sourceNodeId: nodeAId,
        targetNodeId: nodeBId,
        relationshipType: 'prerequisite',
      },
    });
    assert.equal(dup.status, 409);
  });

  it('blocks unauthorized student from reading or modifying private map (403)', async () => {
    const readRes = await request('GET', `/api/mindmaps/${mindMapId}`, { token: studentToken });
    assert.equal(readRes.status, 403);

    const editRes = await request('PUT', `/api/mindmaps/${mindMapId}`, {
      token: studentToken,
      body: { title: 'Hacked Title' },
    });
    assert.equal(editRes.status, 403);
  });

  it('allows public map reading for student while still blocking edits (200 / 403)', async () => {
    const pubRes = await request('PUT', `/api/mindmaps/${mindMapId}`, {
      token: teacherToken,
      body: { visibility: 'public', publicationStatus: 'published' },
    });
    assert.equal(pubRes.status, 200);

    const readRes = await request('GET', `/api/mindmaps/${mindMapId}`, { token: studentToken });
    assert.equal(readRes.status, 200);
    assert.equal(readRes.data.data.nodes.length, 2);
    assert.equal(readRes.data.data.connections.length, 1);

    const searchRes = await request('GET', '/api/mindmaps?search=Quantum&page=1&limit=5', {
      token: studentToken,
    });
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.data.data.mindMaps.some((m) => m._id === mindMapId));

    const editRes = await request('POST', '/api/nodes', {
      token: studentToken,
      body: { mindMapId, title: 'Unauthorized Node' },
    });
    assert.equal(editRes.status, 403);
  });

  it('cascades connection cleanup when a node is deleted and deletes map cleanly (200)', async () => {
    const delNode = await request('DELETE', `/api/nodes/${nodeAId}`, { token: teacherToken });
    assert.equal(delNode.status, 200);

    const connsLeft = await Connection.find({ mindMapId });
    assert.equal(connsLeft.length, 0);

    const delMap = await request('DELETE', `/api/mindmaps/${mindMapId}`, { token: teacherToken });
    assert.equal(delMap.status, 200);
    mindMapId = null; // Already deleted
  });
});
