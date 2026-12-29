const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const http = require('node:http');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');

let server;
let baseUrl;
const testEmail = `member1_test_${Date.now()}@mindmap.edu`;
let studentToken;
let studentId;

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

describe('Phase 5: Authentication & User Management API', () => {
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
  });

  after(async () => {
    if (studentId) {
      await ActivityLog.deleteMany({ userId: studentId });
      await User.findByIdAndDelete(studentId);
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('rejects invalid email and weak password on registration (422)', async () => {
    const res = await request('POST', '/api/auth/register', {
      body: { name: 'A', email: 'bad-email', password: 'weak' },
    });
    assert.equal(res.status, 422);
    assert.equal(res.data.success, false);
    assert.ok(Array.isArray(res.data.errors));
  });

  it('rejects public self-registration as admin (422)', async () => {
    const res = await request('POST', '/api/auth/register', {
      body: {
        name: 'Sneaky Admin',
        email: `admin_${Date.now()}@mindmap.edu`,
        password: 'Password123',
        role: 'admin',
      },
    });
    assert.equal(res.status, 422);
  });

  it('registers a valid student and never exposes passwordHash (201)', async () => {
    const res = await request('POST', '/api/auth/register', {
      body: {
        name: 'Alice Quantum',
        email: testEmail,
        password: 'Password123',
        role: 'student',
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.success, true);
    assert.ok(res.data.data.token);
    assert.equal(res.data.data.user.email, testEmail.toLowerCase());
    assert.equal(res.data.data.user.passwordHash, undefined);

    studentToken = res.data.data.token;
    studentId = res.data.data.user._id;
  });

  it('rejects duplicate email registration (409)', async () => {
    const res = await request('POST', '/api/auth/register', {
      body: {
        name: 'Alice Duplicate',
        email: testEmail,
        password: 'Password123',
      },
    });
    assert.equal(res.status, 409);
  });

  it('rejects login with incorrect password (401)', async () => {
    const res = await request('POST', '/api/auth/login', {
      body: { email: testEmail, password: 'WrongPassword1' },
    });
    assert.equal(res.status, 401);
  });

  it('logs in with valid credentials and returns JWT (200)', async () => {
    const res = await request('POST', '/api/auth/login', {
      body: { email: testEmail, password: 'Password123' },
    });
    assert.equal(res.status, 200);
    assert.ok(res.data.data.token);
    assert.equal(res.data.data.user.passwordHash, undefined);
    studentToken = res.data.data.token;
  });

  it('rejects protected route without JWT (401)', async () => {
    const res = await request('GET', '/api/auth/me');
    assert.equal(res.status, 401);
  });

  it('rejects protected route with invalid JWT (401)', async () => {
    const res = await request('GET', '/api/auth/me', { token: 'invalid.jwt.token' });
    assert.equal(res.status, 401);
  });

  it('returns current user on /api/auth/me with valid JWT (200)', async () => {
    const res = await request('GET', '/api/auth/me', { token: studentToken });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.user.email, testEmail.toLowerCase());
  });

  it('updates authenticated user profile (200)', async () => {
    const res = await request('PUT', '/api/users/profile', {
      token: studentToken,
      body: {
        name: 'Alice Updated',
        profile: { bio: 'Studying Quantum Computing', interests: ['Qubits', 'Linear Algebra'] },
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.user.name, 'Alice Updated');
    assert.equal(res.data.data.user.profile.bio, 'Studying Quantum Computing');
  });

  it('forbids student from accessing admin-only user list (403)', async () => {
    const res = await request('GET', '/api/users', { token: studentToken });
    assert.equal(res.status, 403);
  });

  it('rejects invalid ObjectId parameter on /api/users/:id (400)', async () => {
    const res = await request('GET', '/api/users/not-a-valid-id', { token: studentToken });
    assert.equal(res.status, 400);
  });

  it('rejects expired JWT (401)', async () => {
    const expiredToken = jwt.sign(
      { id: studentId, role: 'student', tokenVersion: 0 },
      process.env.JWT_SECRET,
      { expiresIn: '-1s' }
    );
    const res = await request('GET', '/api/auth/me', { token: expiredToken });
    assert.equal(res.status, 401);
    assert.match(res.data.message, /expired/i);
  });

  it('changes password, invalidates old JWT, and allows login with new password (200)', async () => {
    const changeRes = await request('PATCH', '/api/auth/change-password', {
      token: studentToken,
      body: { currentPassword: 'Password123', newPassword: 'NewPassword456' },
    });
    assert.equal(changeRes.status, 200);

    // Old token must now be rejected because tokenVersion incremented
    const oldTokenRes = await request('GET', '/api/auth/me', { token: studentToken });
    assert.equal(oldTokenRes.status, 401);

    const loginRes = await request('POST', '/api/auth/login', {
      body: { email: testEmail, password: 'NewPassword456' },
    });
    assert.equal(loginRes.status, 200);
    studentToken = loginRes.data.data.token;
  });

  it('allows admin to list users, update role/status, and delete a target user (200)', async () => {
    const stamp = Date.now();
    const adminHash = await bcrypt.hash('AdminPass123', 10);
    const adminUser = await User.create({
      name: 'System Admin',
      email: `sysadmin_${stamp}@mindmap.edu`,
      passwordHash: adminHash,
      role: 'admin',
    });
    const targetUser = await User.create({
      name: 'Target User',
      email: `target_${stamp}@mindmap.edu`,
      passwordHash: adminHash,
      role: 'student',
    });

    const adminLogin = await request('POST', '/api/auth/login', {
      body: { email: adminUser.email, password: 'AdminPass123' },
    });
    const adminToken = adminLogin.data.data.token;

    try {
      const listRes = await request('GET', '/api/users?page=1&limit=5', { token: adminToken });
      assert.equal(listRes.status, 200);
      assert.ok(Array.isArray(listRes.data.data.users));

      const roleRes = await request('PATCH', `/api/users/${targetUser._id}/role`, {
        token: adminToken,
        body: { role: 'teacher' },
      });
      assert.equal(roleRes.status, 200);
      assert.equal(roleRes.data.data.user.role, 'teacher');

      const statusRes = await request('PATCH', `/api/users/${targetUser._id}/status`, {
        token: adminToken,
        body: { accountStatus: 'suspended' },
      });
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.data.data.user.accountStatus, 'suspended');

      const delRes = await request('DELETE', `/api/users/${targetUser._id}`, {
        token: adminToken,
      });
      assert.equal(delRes.status, 200);
    } finally {
      await ActivityLog.deleteMany({ userId: { $in: [adminUser._id, targetUser._id] } });
      await User.deleteMany({ _id: { $in: [adminUser._id, targetUser._id] } });
    }
  });
});
