const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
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
const Comment = require('../models/Comment');
const Resource = require('../models/Resource');
const Version = require('../models/Version');
const ActivityLog = require('../models/ActivityLog');

let server;
let baseUrl;
let ownerToken;
let ownerId;
let collabToken;
let collabId;
let outsiderToken;
let outsiderId;
let subjectId;
let mindMapId;
let nodeId;
let versionId;
let resourceId;
let uploadedFilePath;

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

describe('Phase 8 & 10: Collaboration, Versions, Comments, fs & Streams', () => {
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
    const registerUser = async (name, email, role) => {
      const r = await request('POST', '/api/auth/register', {
        body: { name, email, password: 'Password123', role },
      });
      return { token: r.data.data.token, id: r.data.data.user._id };
    };

    const owner = await registerUser('Owner User', `owner_${stamp}@mindmap.edu`, 'student');
    ownerToken = owner.token;
    ownerId = owner.id;
    await User.findByIdAndUpdate(ownerId, { role: 'teacher' });

    const collab = await registerUser('Collab User', `collab_${stamp}@mindmap.edu`, 'student');
    collabToken = collab.token;
    collabId = collab.id;

    const outsider = await registerUser('Outsider User', `outsider_${stamp}@mindmap.edu`, 'student');
    outsiderToken = outsider.token;
    outsiderId = outsider.id;

    const sub = await request('POST', '/api/subjects', {
      token: ownerToken,
      body: { name: `Collab Subject ${stamp}`, category: 'CS' },
    });
    subjectId = sub.data.data.subject._id;

    const map = await request('POST', '/api/mindmaps', {
      token: ownerToken,
      body: { title: 'Distributed Systems Map', subjectId, visibility: 'private' },
    });
    mindMapId = map.data.data.mindMap._id;

    const n = await request('POST', '/api/nodes', {
      token: ownerToken,
      body: { mindMapId, title: 'Consensus Algorithms' },
    });
    nodeId = n.data.data.node._id;
  });

  after(async () => {
    if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
      await fs.promises.unlink(uploadedFilePath).catch(() => {});
    }
    if (mindMapId) {
      await Promise.all([
        Resource.deleteMany({ mindMapId }),
        Version.deleteMany({ mindMapId }),
        Comment.deleteMany({ mindMapId }),
        Connection.deleteMany({ mindMapId }),
        Node.deleteMany({ mindMapId }),
        MindMap.findByIdAndDelete(mindMapId),
      ]);
    }
    if (subjectId) await Subject.findByIdAndDelete(subjectId);
    const userIds = [ownerId, collabId, outsiderId].filter(Boolean);
    if (userIds.length > 0) {
      await ActivityLog.deleteMany({ userId: { $in: userIds } });
      await User.deleteMany({ _id: { $in: userIds } });
    }
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  });

  it('shares a private map with viewer role and enforces viewer vs editor permissions', async () => {
    const shareRes = await request('POST', `/api/collaboration/${mindMapId}/collaborators`, {
      token: ownerToken,
      body: { userId: collabId, role: 'viewer' },
    });
    assert.equal(shareRes.status, 200);
    assert.equal(shareRes.data.data.collaborators.length, 1);

    // Viewer can comment
    const commentRes = await request('POST', '/api/comments', {
      token: collabToken,
      body: { mindMapId, nodeId, content: 'Great starting concept!' },
    });
    assert.equal(commentRes.status, 201);

    // Viewer cannot create a version snapshot (requires editor)
    const deniedVersion = await request('POST', `/api/versions/${mindMapId}`, {
      token: collabToken,
      body: { changeSummary: 'Unauthorized snapshot' },
    });
    assert.equal(deniedVersion.status, 403);

    // Upgrade to editor
    const upgradeRes = await request(
      'PATCH',
      `/api/collaboration/${mindMapId}/collaborators/${collabId}`,
      { token: ownerToken, body: { role: 'editor' } }
    );
    assert.equal(upgradeRes.status, 200);

    // Editor can now save a version snapshot
    const versionRes = await request('POST', `/api/versions/${mindMapId}`, {
      token: collabToken,
      body: { changeSummary: 'Initial consensus node' },
    });
    assert.equal(versionRes.status, 201);
    versionId = versionRes.data.data.version._id;
  });

  it('streams MindMap NDJSON export via Readable + Transform streams (200)', async () => {
    const res = await fetch(`${baseUrl}/api/collaboration/${mindMapId}/export`, {
      headers: { Authorization: `Bearer ${collabToken}` },
    });
    assert.equal(res.status, 200);
    const text = await res.text();
    const lines = text.trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(lines[0].recordType, 'mindmap');
    assert.equal(lines[1].recordType, 'node');
    assert.equal(lines[1].title, 'Consensus Algorithms');
  });

  it('rejects invalid file type (422) and uploads, streams, and deletes a valid PDF resource', async () => {
    // 1. Missing file
    const missingForm = new FormData();
    missingForm.append('mindMapId', mindMapId);
    const missingRes = await fetch(`${baseUrl}/api/resources`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${collabToken}` },
      body: missingForm,
    });
    assert.equal(missingRes.status, 400);

    // 2. Invalid file type (.txt)
    const badForm = new FormData();
    badForm.append('mindMapId', mindMapId);
    badForm.append('file', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
    const badRes = await fetch(`${baseUrl}/api/resources`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${collabToken}` },
      body: badForm,
    });
    assert.equal(badRes.status, 422);

    // 3. Spoofed PDF (invalid magic bytes)
    const spoofForm = new FormData();
    spoofForm.append('mindMapId', mindMapId);
    spoofForm.append('file', new Blob(['NOT_A_REAL_PDF'], { type: 'application/pdf' }), 'spoof.pdf');
    const spoofRes = await fetch(`${baseUrl}/api/resources`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${collabToken}` },
      body: spoofForm,
    });
    assert.equal(spoofRes.status, 422);

    // 4. Oversized file (> 10 MB)
    const bigBuf = Buffer.alloc(10.5 * 1024 * 1024, 'A');
    const bigForm = new FormData();
    bigForm.append('mindMapId', mindMapId);
    bigForm.append('file', new Blob([bigBuf], { type: 'application/pdf' }), 'huge.pdf');
    const bigRes = await fetch(`${baseUrl}/api/resources`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${collabToken}` },
      body: bigForm,
    });
    assert.equal(bigRes.status, 400);

    // 2. Valid PDF upload
    const pdfBytes = Buffer.from('%PDF-1.4\n%MindMap Academy Test PDF\n%%EOF\n', 'utf8');
    const goodForm = new FormData();
    goodForm.append('mindMapId', mindMapId);
    goodForm.append('nodeId', nodeId);
    goodForm.append('title', 'Raft Lecture Notes');
    goodForm.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'raft.pdf');

    const upRes = await fetch(`${baseUrl}/api/resources`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${collabToken}` },
      body: goodForm,
    });
    assert.equal(upRes.status, 201);
    const upJson = await upRes.json();
    resourceId = upJson.data.resource._id;
    uploadedFilePath = upJson.data.resource.filepath;
    assert.ok(fs.existsSync(uploadedFilePath));
    assert.ok(upJson.data.sha256);

    // 3. Outsider cannot download (403)
    const forbiddenDl = await fetch(`${baseUrl}/api/resources/${resourceId}/download`, {
      headers: { Authorization: `Bearer ${outsiderToken}` },
    });
    assert.equal(forbiddenDl.status, 403);

    // 4. Collaborator streams download (200)
    const dlRes = await fetch(`${baseUrl}/api/resources/${resourceId}/download`, {
      headers: { Authorization: `Bearer ${collabToken}` },
    });
    assert.equal(dlRes.status, 200);
    const downloaded = Buffer.from(await dlRes.arrayBuffer());
    assert.equal(downloaded.toString('utf8'), pdfBytes.toString('utf8'));

    // 5. Delete resource removes both DB record and disk file
    const delRes = await request('DELETE', `/api/resources/${resourceId}`, { token: collabToken });
    assert.equal(delRes.status, 200);
    assert.equal(fs.existsSync(uploadedFilePath), false);
    uploadedFilePath = null;
  });

  it('restores a saved version snapshot and records activity logs (200)', async () => {
    await request('PUT', `/api/mindmaps/${mindMapId}`, {
      token: ownerToken,
      body: { title: 'Temporary Edited Title' },
    });

    const restoreRes = await request('POST', `/api/versions/${mindMapId}/restore/${versionId}`, {
      token: ownerToken,
    });
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.data.data.mindMap.title, 'Distributed Systems Map');

    const logsRes = await request('GET', `/api/collaboration/${mindMapId}/activity`, {
      token: ownerToken,
    });
    assert.equal(logsRes.status, 200);
    assert.ok(logsRes.data.data.logs.length >= 4);
  });
});
