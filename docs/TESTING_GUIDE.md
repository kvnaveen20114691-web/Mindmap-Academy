# MindMap Academy — Testing Documentation

MindMap Academy uses **Node.js built-in test runner (`node --test`)** for automated unit and API integration testing, alongside a **63-request Postman Collection** (`docs/mindmap-academy.postman_collection.json`) for manual/interactive verification.

---

## 1. Running Automated Tests

> **Important:** Integration tests perform live reads, writes, and cleanup in MongoDB Atlas. Use a dedicated test database (e.g., `mindmap_academy_test` in `MONGO_URI`) when running tests so production/demo data stays untouched.

```powershell
# Run all automated test suites
npm test

# Run a single module's test file
node --test src/tests/auth.test.js
node --test src/tests/mindmap.test.js
node --test src/tests/graph.test.js
node --test src/tests/collaboration.test.js
node --test src/tests/analytics.test.js
```

---

## 2. Test Coverage Matrix (Success & Failure Cases)

### `src/tests/auth.test.js` (Member 1 — Authentication & Users)
- **Registration validation:** Rejects invalid email/weak password (`422`), blocks public `admin` self-registration (`422`), rejects duplicate email (`409`), registers student/teacher (`201`) without exposing `passwordHash`.
- **Login & JWT:** Rejects wrong password (`401`), issues JWT on valid login (`200`), rejects missing/invalid/expired JWT (`401`).
- **Session & Password Change:** Verifies `/api/auth/me` (`200`), updates profile (`200`), increments `tokenVersion` on password change so old tokens are invalidated (`401`), and allows login with new password (`200`).
- **RBAC & Admin:** Blocks student from admin user list (`403`), rejects invalid `ObjectId` (`400`), and verifies admin user listing, role update, status suspension, and user deletion (`200`).

### `src/tests/mindmap.test.js` (Member 2 — Mind Maps, Subjects, Nodes & Connections)
- **Role enforcement:** Blocks student from creating subjects (`403`), allows teacher (`201`).
- **CRUD & Graph constraints:** Creates mind map, nodes, and prerequisite edges (`201`); rejects self-loops (`422`) and duplicate edges (`409`).
- **Visibility & Cleanup:** Blocks unauthorized reads/edits on private maps (`403`), allows public map reads (`200`) while blocking edits (`403`), and cascades connection/resource/progress cleanup on node and map deletion (`200`).

### `src/tests/graph.test.js` (Member 3 — Knowledge Graph Engine)
- **Pure Unit Tests (7A):** BFS traversal & hop levels, DFS discovery/finish timestamps, 3-color cycle detection on DAG vs. cyclic graphs, Kahn's topological sort with disconnected nodes, and related concept discovery within `maxDepth`.
- **API Tests (7B):** Blocks circular `prerequisite` edge creation (`422`), runs `/bfs`, `/dfs`, `/cycles`, `/topological-sort`, `/learning-sequence`, and `/dependencies/:nodeId` (`200`).

### `src/tests/collaboration.test.js` (Member 4 — Collaboration, Versions, `fs` & Streams)
- **Permissions:** Shares private map (`viewer`), verifies comment access (`201`), blocks `viewer` from creating versions (`403`), upgrades to `editor` (`200`), and creates version snapshot (`201`).
- **Streams & Files:** Streams NDJSON export via `Readable` + `Transform` (`200`); rejects missing file (`400`), invalid extension/MIME (`422`), spoofed PDF magic bytes (`422`), and oversized >10 MB file (`400`); uploads valid PDF with SHA-256 checksum (`201`), blocks outsider download (`403`), streams authorized download (`200`), and unlinks file on delete (`200`).
- **Version Restore & Logs:** Restores saved snapshot inside a MongoDB transaction (`200`) and verifies activity logs (`200`).

### `src/tests/analytics.test.js` (Member 5 — Learning Analytics & Recommendations)
- **Rule-based Graph Recommendations:** Recommends unlocked root concept (`Vectors`) first and lists dependent concepts as blocked (`200`).
- **Progress Tracking:** Marks/unmarks concepts (`200`), recalculates `progressPercentage`, and unlocks downstream concepts (`Matrices`).
- **MongoDB Aggregations & Sync:** Generates user overview (`$match`, `$lookup`, `$project`), subject-wise report (`$group`, `$avg`), teacher map analytics (`200`, blocked for students `403`), and recalculates stored `progressPercentage` automatically when nodes are added or deleted.
