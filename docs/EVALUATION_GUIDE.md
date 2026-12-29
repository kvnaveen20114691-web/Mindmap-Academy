# MindMap Academy — 5-Member Contribution & Evaluation Guide

This document prepares all five team members to explain their exact code, architecture, database operations, and testing results during lecturer evaluation.

---

## 1. Individual Contribution Breakdown

### Member 1 — Authentication & User Management
- **Models:** `src/models/User.js`
- **Utilities & Middleware:** `src/utils/generateToken.js`, `src/utils/validators.js`, `src/middleware/authMiddleware.js`, `src/middleware/roleMiddleware.js`, `src/middleware/validationMiddleware.js`
- **Controllers & Routes:** `src/controllers/authController.js`, `src/controllers/userController.js`, `src/routes/authRoutes.js`, `src/routes/userRoutes.js`
- **Tests:** `src/tests/auth.test.js` (13 automated tests)
- **What to explain:**
  - Passwords are hashed using `bcryptjs` (`SALT_ROUNDS = 12`) and never stored in plaintext.
  - `User` schema sets `passwordHash: { select: false }` and strips `passwordHash` in `toJSON`/`toObject` transforms.
  - Public registration blocks `role: "admin"` (`422`), and `POST /api/auth/login` uses `express-rate-limit` (15 attempts / 15 min).
  - `authMiddleware` verifies the Bearer JWT, loads the active user, checks `accountStatus !== 'suspended'`, and attaches `req.user` for all downstream modules.

### Member 2 — Mind Map, Subject, Node & Connection Management
- **Models:** `src/models/Subject.js`, `src/models/MindMap.js`, `src/models/Node.js`, `src/models/Connection.js`
- **Controllers & Routes:** `subjectController.js`/`subjectRoutes.js`, `mindmapController.js`/`mindmapRoutes.js`, `nodeController.js`/`nodeRoutes.js`, `connectionController.js`/`connectionRoutes.js`
- **Tests:** `src/tests/mindmap.test.js` (6 automated tests)
- **What to explain:**
  - Explains **Referencing vs. Embedding**: `Node` and `Connection` are separate referenced collections (avoiding MongoDB's 16 MB document limit and enabling independent CRUD), whereas `MindMap.collaborators` and `Node.position` are embedded for fast single-read access.
  - `Connection` uses a Mongoose `pre('validate')` hook (`this.invalidate`) to reject self-loops (`422`) and a compound unique index `{ mindMapId, sourceNodeId, targetNodeId, relationshipType }` to prevent duplicate edges (`409`).
  - Deleting a `MindMap` cascades cleanup across `Node`, `Connection`, `Comment`, `Version`, and `LearningProgress`.

### Member 3 — Knowledge Graph Engine
- **Services:** `src/services/graphAlgorithms.js`, `src/services/dependencyService.js`, `src/services/graphService.js`
- **Controller & Routes:** `src/controllers/graphController.js`, `src/routes/graphRoutes.js`
- **Tests:** `src/tests/graph.test.js` (8 unit + API tests)
- **What to explain:**
  - `graphAlgorithms.js` implements **BFS** (queue + hop levels), **DFS** (discovery/finish timestamps), **3-color DFS Cycle Detection** (`0=unvisited, 1=visiting, 2=visited`, returning the exact `cyclePath`), **Kahn's Topological Sort** (with difficulty/title tie-breaking), **Reverse BFS Ancestor Extraction**, and **Related Concept Discovery**.
  - Integrated into Member 2's `connectionController.createConnection`: adding a `prerequisite` edge automatically simulates cycle detection and rejects circular dependencies (`422`) before writing to Atlas.
  - `generateLearningSequence` extracts the induced prerequisite subgraph for any target concept (e.g., *Shor's Algorithm*) and labels steps as `completed`, `ready`, or `locked`.

### Member 4 — Collaboration, Resource Management, `fs` & Streams
- **Models:** `src/models/Comment.js`, `src/models/Resource.js`, `src/models/Version.js`, `src/models/ActivityLog.js`
- **Middleware & Services:** `src/middleware/uploadMiddleware.js`, `src/services/collaborationService.js`, `src/services/fileService.js`
- **Controllers & Routes:** `collaborationController.js`/`collaborationRoutes.js`, `commentController.js`/`commentRoutes.js`, `versionController.js`/`versionRoutes.js`, `resourceController.js`/`resourceRoutes.js`
- **Tests:** `src/tests/collaboration.test.js` (4 automated tests)
- **What to explain:**
  - `collaborationService.checkMapAccess(mindMapId, user, requiredRole)` enforces `owner > editor > viewer` across all map-scoped endpoints.
  - `uploadMiddleware.js` validates MIME types + extensions (PDF, PNG, JPG, WEBP), enforces size limits, and generates UUID filenames to prevent path traversal.
  - `fileService.js` uses `fs.createReadStream` + `Buffer` chunks to compute SHA-256 checksums and stream downloads via `.pipe(res)`, `fs.promises.unlink` for safe deletion, and a `Readable` + `Transform` + `stream.pipeline` flow for streaming NDJSON mind-map exports.
  - `Version` implements the **Snapshot Pattern** to save and restore full map states.

### Member 5 — Learning Analytics & Recommendations
- **Models:** `src/models/LearningProgress.js`
- **Services:** `src/services/analyticsService.js`, `src/services/recommendationService.js`
- **Controllers & Routes:** `progressController.js`/`progressRoutes.js`, `analyticsController.js`/`analyticsRoutes.js`
- **Tests:** `src/tests/analytics.test.js` (3 automated tests)
- **What to explain:**
  - `LearningProgress` enforces one progress record per user per map via compound unique index `{ userId: 1, mindMapId: 1 }`.
  - `analyticsService.js` uses **MongoDB Aggregation Pipelines** (`$match`, `$lookup`, `$unwind`, `$group`, `$project`, `$round`) for user overviews, subject-wise reports, and teacher/owner map learner analytics.
  - `recommendationService.js` integrates Member 3's prerequisite graph with `LearningProgress` using a **rule-based recommendation engine** (no fake AI claims): concepts whose prerequisites are all completed are ranked by how many downstream concepts they unlock (`outDegree`) and difficulty, while locked concepts list their exact `missingPrerequisites`.

---

## 2. Common Lecturer Evaluation Questions & Answers

1. **Why did you use a Service Layer in addition to MVC?**
   - Keeps controllers focused purely on HTTP (`req`, `res`, status codes), avoids duplicating logic (e.g., `checkMapAccess`), and lets algorithms like `graphAlgorithms.js` be unit-tested independently of Express.
2. **Why reference `Node` and `Connection` instead of embedding them inside `MindMap`?**
   - Mind maps can grow large and have concurrent edits; referencing avoids MongoDB's 16 MB BSON document limit, enables targeted queries/indexes, and supports independent node/edge CRUD.
3. **Why stream file downloads and exports instead of `fs.readFileSync`?**
   - `fs.readFileSync` blocks the Node.js event loop and loads the entire file into RAM. `fs.createReadStream` and `Readable -> Transform -> pipeline` process data chunk-by-chunk in `Buffer`s with constant memory usage.
4. **How do you prevent unauthorized users from accessing private maps or files?**
   - Every protected route passes through `authMiddleware` (JWT) and then `checkMapAccess(mindMapId, req.user, requiredRole)` before reading/streaming any data or file.
5. **How does your recommendation engine work without AI?**
   - It is deterministic and rule-based: it inspects the prerequisite DAG from Member 3 and completed nodes from Member 5, surfaces unlocked concepts ranked by downstream impact (`outDegree`) and difficulty, and reports exact missing prerequisites for locked concepts.

---

## 3. Recommended 10-Minute Live Demo Sequence

1. **Atlas & Health Check:** Show MongoDB Atlas cluster + `GET /api/health` (`"database": "connected"`).
2. **Auth (Member 1):** Register a teacher and a student; show `passwordHash` is absent and JWT is required on `/api/auth/me`.
3. **Map & Graph (Members 2 & 3):** Create Subject -> Mind Map -> Nodes (*Vectors*, *Matrices*, *Superposition*, *Shor's Algorithm*) -> Prerequisite edges; attempt a circular edge (`422` rejected!), then call `GET /api/graph/:id/learning-sequence`.
4. **Collaboration & Streams (Member 4):** Share map with student as `viewer` (edit blocked `403`), upgrade to `editor`, upload PDF, stream download, and stream `/export` NDJSON.
5. **Progress & Analytics (Member 5):** Check `/api/analytics/recommendations/:id` (*Vectors* recommended), mark *Vectors* complete (`33%`), re-check recommendations (*Matrices* unlocked!), and show `/api/analytics/subjects`.
