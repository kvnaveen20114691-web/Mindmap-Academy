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
const LearningProgress = require('../models/LearningProgress');
const ActivityLog = require('../models/ActivityLog');

let server;
let baseUrl;
let teacherToken;
let teacherId;
let studentToken;
let studentId;
let subjectId;
let mindMapId;
let nodeVectorsId;
let nodeMatricesId;
let nodeStatesId;

const request = async (method, urlPath, { body, token } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
};

describe('Phase 9: Learning Analytics & Recommendations API', () => {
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
    const t = await request('POST', '/api/auth/register', {
      body: {
        name: 'Analytics Teacher',
        email: `ateacher_${stamp}@mindmap.edu`,
        password: 'Password123',
        role: 'student',
      },
    });
    teacherToken = t.data.data.token;
    teacherId = t.data.data.user._id;
    await User.findByIdAndUpdate(teacherId, { role: 'teacher' });

    const s = await request('POST', '/api/auth/register', {
      body: {
        name: 'Analytics Student',
        email: `astudent_${stamp}@mindmap.edu`,
        password: 'Password123',
        role: 'student',
      },
    });
    studentToken = s.data.data.token;
    studentId = s.data.data.user._id;

    const sub = await request('POST', '/api/subjects', {
      token: teacherToken,
      body: { name: `Analytics Physics ${stamp}`, category: 'Physics' },
    });
    subjectId = sub.data.data.subject._id;

    const map = await request('POST', '/api/mindmaps', {
      token: teacherToken,
      body: {
        title: 'Quantum Linear Algebra',
        subjectId,
        visibility: 'public',
        publicationStatus: 'published',
      },
    });
    mindMapId = map.data.data.mindMap._id;

    const n1 = await request('POST', '/api/nodes', {
      token: teacherToken,
      body: { mindMapId, title: 'Vectors', difficulty: 'beginner' },
    });
    const n2 = await request('POST', '/api/nodes', {
      token: teacherToken,
      body: { mindMapId, title: 'Matrices', difficulty: 'intermediate' },
    });
    const n3 = await request('POST', '/api/nodes', {
      token: teacherToken,
      body: { mindMapId, title: 'Quantum States', difficulty: 'advanced' },
    });
    nodeVectorsId = n1.data.data.node._id;
    nodeMatricesId = n2.data.data.node._id;
    nodeStatesId = n3.data.data.node._id;

    await request('POST', '/api/connections', {
      token: teacherToken,
      body: {
        mindMapId,
        sourceNodeId: nodeVectorsId,
        targetNodeId: nodeMatricesId,
        relationshipType: 'prerequisite',
      },
    });
    await request('POST', '/api/connections', {
      token: teacherToken,
      body: {
        mindMapId,
        sourceNodeId: nodeMatricesId,
        targetNodeId: nodeStatesId,
        relationshipType: 'prerequisite',
      },
    });
  });

  after(async () => {
    if (mindMapId) {
      await Promise.all([
        LearningProgress.deleteMany({ mindMapId }),
        Connection.deleteMany({ mindMapId }),
        Node.deleteMany({ mindMapId }),
        MindMap.findByIdAndDelete(mindMapId),
      ]);
    }
    if (subjectId) await Subject.findByIdAndDelete(subjectId);
    const userIds = [teacherId, studentId].filter(Boolean);
    if (userIds.length > 0) {
      await ActivityLog.deleteMany({ userId: { $in: userIds } });
      await User.deleteMany({ _id: { $in: userIds } });
    }
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  });

  it('recommends Vectors first and lists Matrices & Quantum States as blocked', async () => {
    const rec = await request('GET', `/api/analytics/recommendations/${mindMapId}`, {
      token: studentToken,
    });
    assert.equal(rec.status, 200);
    assert.equal(rec.data.data.recommendedNext.length, 1);
    assert.equal(rec.data.data.recommendedNext[0].node.title, 'Vectors');
    assert.equal(rec.data.data.blockedConcepts.length, 2);
  });

  it('updates progress percentage and unlocks Matrices after completing Vectors', async () => {
    const complete1 = await request('POST', `/api/progress/${mindMapId}/complete/${nodeVectorsId}`, {
      token: studentToken,
    });
    assert.equal(complete1.status, 200);
    assert.equal(complete1.data.data.progress.progressPercentage, 33);

    const detail = await request('GET', `/api/progress/${mindMapId}`, { token: studentToken });
    assert.equal(detail.status, 200);
    assert.equal(detail.data.data.completedCount, 1);
    assert.equal(detail.data.data.incompleteCount, 2);

    const rec2 = await request('GET', `/api/analytics/recommendations/${mindMapId}`, {
      token: studentToken,
    });
    assert.equal(rec2.status, 200);
    assert.equal(rec2.data.data.recommendedNext[0].node.title, 'Matrices');

    // Unmark Vectors -> back to 0%
    const unmark = await request('DELETE', `/api/progress/${mindMapId}/complete/${nodeVectorsId}`, {
      token: studentToken,
    });
    assert.equal(unmark.status, 200);
    assert.equal(unmark.data.data.progress.progressPercentage, 0);

    // Re-complete Vectors for aggregation test
    await request('POST', `/api/progress/${mindMapId}/complete/${nodeVectorsId}`, {
      token: studentToken,
    });
  });

  it('generates MongoDB aggregation overview, subject report, and teacher map analytics', async () => {
    const [overview, subjects, mapAnalytics, forbiddenAnalytics] = await Promise.all([
      request('GET', '/api/analytics/overview', { token: studentToken }),
      request('GET', '/api/analytics/subjects', { token: studentToken }),
      request('GET', `/api/analytics/mindmap/${mindMapId}`, { token: teacherToken }),
      request('GET', `/api/analytics/mindmap/${mindMapId}`, { token: studentToken }),
    ]);

    assert.equal(overview.status, 200);
    assert.equal(overview.data.data.overview.totalMapsStarted, 1);
    assert.equal(overview.data.data.overview.averageProgress, 33);

    assert.equal(subjects.status, 200);
    assert.equal(subjects.data.data.reports.length, 1);
    assert.equal(subjects.data.data.reports[0].totalConceptsCompleted, 1);

    assert.equal(mapAnalytics.status, 200);
    assert.equal(mapAnalytics.data.data.summary.totalLearners, 1);
    assert.equal(mapAnalytics.data.data.conceptCompletionStats[0].title, 'Vectors');

    assert.equal(forbiddenAnalytics.status, 403);
  });

  it('recalculates stored progressPercentage when a node is added or deleted', async () => {
    // Currently 1 of 3 nodes completed (33%). Add a 4th node -> 1 of 4 (25%)
    const n4 = await request('POST', '/api/nodes', {
      token: teacherToken,
      body: { mindMapId, title: 'Entanglement', difficulty: 'intermediate' },
    });
    assert.equal(n4.status, 201);
    const n4Id = n4.data.data.node._id;

    const ovAfterAdd = await request('GET', '/api/analytics/overview', { token: studentToken });
    assert.equal(ovAfterAdd.data.data.overview.averageProgress, 25);

    // Delete the 4th node -> back to 1 of 3 (33%)
    const delN4 = await request('DELETE', `/api/nodes/${n4Id}`, { token: teacherToken });
    assert.equal(delN4.status, 200);

    const ovAfterDel = await request('GET', '/api/analytics/overview', { token: studentToken });
    assert.equal(ovAfterDel.data.data.overview.averageProgress, 33);
  });
});
