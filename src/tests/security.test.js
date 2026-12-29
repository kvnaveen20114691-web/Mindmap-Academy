const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const http = require('node:http');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Subject = require('../models/Subject');
const MindMap = require('../models/MindMap');
const ActivityLog = require('../models/ActivityLog');

let server;
let baseUrl;
let userAToken;
let userAId;
let userBToken;
let userBId;
let subjectId;
let privateMapId;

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

describe('Security Hardening, Query Validation, Favorites & Rate Limit', () => {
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
    const regA = await request('POST', '/api/auth/register', {
      body: { name: 'User A', email: `seca_${stamp}@mindmap.edu`, password: 'Password123' },
    });
    userAToken = regA.data.data.token;
    userAId = regA.data.data.user._id;
    await User.findByIdAndUpdate(userAId, { role: 'teacher' });

    const regB = await request('POST', '/api/auth/register', {
      body: { name: 'User B', email: `secb_${stamp}@mindmap.edu`, password: 'Password123' },
    });
    userBToken = regB.data.data.token;
    userBId = regB.data.data.user._id;

    const sub = await request('POST', '/api/subjects', {
      token: userAToken,
      body: { name: `Security Subject ${stamp}`, category: 'CS' },
    });
    subjectId = sub.data.data.subject._id;

    const map = await request('POST', '/api/mindmaps', {
      token: userAToken,
      body: { title: 'Private Security Map', subjectId, visibility: 'private' },
    });
    privateMapId = map.data.data.mindMap._id;
  });

  after(async () => {
    if (privateMapId) await MindMap.findByIdAndDelete(privateMapId);
    if (subjectId) await Subject.findByIdAndDelete(subjectId);
    const ids = [userAId, userBId].filter(Boolean);
    if (ids.length > 0) {
      await ActivityLog.deleteMany({ userId: { $in: ids } });
      await User.deleteMany({ _id: { $in: ids } });
    }
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  });

  it('rejects public teacher self-registration (422)', async () => {
    const res = await request('POST', '/api/auth/register', {
      body: {
        name: 'Unauthorized Teacher',
        email: `tblock_${Date.now()}@mindmap.edu`,
        password: 'Password123',
        role: 'teacher',
      },
    });
    assert.equal(res.status, 422);
    assert.match(res.data.errors[0].message, /student accounts/i);
  });

  it('rejects invalid search and category query objects with 400', async () => {
    const [mSearch, mCat, sSearch, sCat, pubCat, nSearch, uSearch] = await Promise.all([
      request('GET', '/api/mindmaps?search[$ne]=x', { token: userAToken }),
      request('GET', '/api/mindmaps?category[$gt]=a', { token: userAToken }),
      request('GET', '/api/subjects?search[$ne]=x', { token: userAToken }),
      request('GET', '/api/subjects?category[$ne]=x', { token: userAToken }),
      request('GET', '/api/subjects/public?category[$ne]=x'),
      request('GET', `/api/nodes/mindmap/${privateMapId}?search[$ne]=x`, { token: userAToken }),
      request('GET', '/api/users/search?q[$ne]=x', { token: userAToken }),
    ]);

    for (const res of [mSearch, mCat, sSearch, sCat, pubCat, nSearch, uSearch]) {
      assert.equal(res.status, 400);
      assert.equal(res.data.success, false);
    }
  });

  it('returns 404 for nonexistent favorite subject or mind map', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const subRes = await request('POST', `/api/users/favorites/subjects/${fakeId}`, {
      token: userBToken,
    });
    assert.equal(subRes.status, 404);

    const mapRes = await request('POST', `/api/users/favorites/mindmaps/${fakeId}`, {
      token: userBToken,
    });
    assert.equal(mapRes.status, 404);
  });

  it('forbids favoriting another user private mind map (403)', async () => {
    const res = await request('POST', `/api/users/favorites/mindmaps/${privateMapId}`, {
      token: userBToken,
    });
    assert.equal(res.status, 403);
  });

  it('toggles favorites cleanly without creating duplicates', async () => {
    const addRes = await request('POST', `/api/users/favorites/subjects/${subjectId}`, {
      token: userBToken,
    });
    assert.equal(addRes.status, 200);
    assert.equal(addRes.data.data.isFavorite, true);
    assert.equal(addRes.data.data.favoriteSubjectIds.length, 1);

    // Calling again removes it cleanly instead of duplicating
    const remRes = await request('POST', `/api/users/favorites/subjects/${subjectId}`, {
      token: userBToken,
    });
    assert.equal(remRes.status, 200);
    assert.equal(remRes.data.data.isFavorite, false);
    assert.equal(remRes.data.data.favoriteSubjectIds.length, 0);
  });

  it('enforces login rate limiter and returns 429 after 15 attempts', async () => {
    let lastStatus = 200;
    for (let i = 0; i < 16; i += 1) {
      const res = await request('POST', '/api/auth/login', {
        body: { email: `nonexistent_${Date.now()}@mindmap.edu`, password: 'WrongPassword1' },
      });
      lastStatus = res.status;
    }
    assert.equal(lastStatus, 429);
  });

  it('handles missing MONGO_URI failure cleanly in connectDB', async () => {
    const originalUri = process.env.MONGO_URI;
    await disconnectDB();
    try {
      delete process.env.MONGO_URI;
      await assert.rejects(() => connectDB(), /MONGO_URI is missing/);
    } finally {
      process.env.MONGO_URI = originalUri;
      await connectDB();
    }
  });
});
