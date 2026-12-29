# MindMap Academy

**Intelligent Learning and Knowledge Mapping Platform** built with **Node.js, Express.js, MongoDB Atlas (Mongoose), and React**.

MindMap Academy enables students and teachers to organize concepts into interactive knowledge graphs, enforce prerequisite-based learning sequences using real graph algorithms, collaborate with role-based permissions, stream educational resources, and track learning analytics.

---

## 1. Architecture: Modular Monolith + MVC + Service Layer

```text
React Frontend (Vite + Axios)
  -> Express Routes (/api/...)
  -> Validation Middleware (ObjectId, input shape, Multer file checks)
  -> Auth Middleware (JWT verification -> attaches req.user)
  -> Authorization Middleware (Role check + Owner/Editor/Viewer map access)
  -> Controller (HTTP req/res handling, standardized JSON responses)
  -> Service Layer (Graph algorithms, file streams, collaboration, analytics, recommendations)
  -> Mongoose Models -> MongoDB Atlas
  -> Central Error Middleware (consistent JSON errors, no leaked stack traces)
```

---

## 2. Technology Stack

- **Backend:** Node.js, Express.js, CommonJS
- **Database:** MongoDB Atlas + Mongoose ODM
- **Security & Auth:** `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`, `dotenv`
- **File Handling & Streams:** `multer`, Node.js `fs` / `fs.promises`, `Buffer`, `Readable`, `Transform`, `stream.pipeline`
- **Frontend:** React 19, Vite, Axios
- **Testing:** Node.js built-in test runner (`node:test`) + Postman Collection (`docs/mindmap-academy.postman_collection.json`)

---

## 3. MongoDB Atlas Database Design (10 Collections)

1. **`users`** — Accounts, `passwordHash` (`select: false` + `toJSON` strip), roles (`student`, `teacher`, `admin`), embedded `profile`, `accountStatus`.
2. **`subjects`** — Academic subjects (`name`, `category`, `description`, `creatorId`).
3. **`mindmaps`** — Map metadata, `ownerId`, `subjectId`, `visibility` (`private` | `shared` | `public`), `publicationStatus`, and embedded `collaborators` (`viewer` | `editor`).
4. **`nodes`** — Concept nodes (`mindMapId`, `title`, `difficulty`, `estimatedMinutes`, embedded `position`).
5. **`connections`** — Typed directed edges (`prerequisite`, `related`, `subtopic`, `builds_on`), self-loop prevention, unique compound index preventing duplicate edges.
6. **`comments`** — Map-level and node-level discussion threads.
7. **`resources`** — Metadata for uploaded PDFs/images (`filename`, `filepath`, `mimeType`, `size`, `ownerId`, `mindMapId`, `nodeId`).
8. **`versions`** — Immutable point-in-time snapshots (`versionNumber`, `snapshotData`) using the MongoDB Snapshot Pattern.
9. **`learningprogress`** — Per-user, per-map completion tracking (`completedNodeIds`, `progressPercentage`, `lastActivity`).
10. **`activitylogs`** — Audit trail of user actions (`REGISTER`, `LOGIN`, `CREATE_MAP`, `SHARE_MAP`, `UPLOAD_RESOURCE`, `COMPLETE_CONCEPT`, etc.).

---

## 4. API Reference Summary

| Prefix | Module | Key Endpoints |
| :--- | :--- | :--- |
| `/api/health` | System | `GET /` (server & live MongoDB Atlas status) |
| `/api/auth` | Member 1 | `POST /register`, `POST /login` (rate-limited), `GET /me`, `PATCH /change-password` |
| `/api/users` | Member 1 | `GET /profile`, `PUT /profile`, `GET /search`, Admin: `GET /`, `GET /:id`, `PATCH /:id/role`, `PATCH /:id/status`, `DELETE /:id` |
| `/api/subjects` | Member 2 | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` |
| `/api/mindmaps` | Member 2 | `POST /`, `GET /` (search/filter/sort/paginate), `GET /:id`, `PUT /:id`, `DELETE /:id` |
| `/api/nodes` | Member 2 | `POST /`, `GET /mindmap/:mindMapId`, `GET /:id`, `PUT /:id`, `DELETE /:id` |
| `/api/connections` | Member 2 | `POST /`, `GET /mindmap/:mindMapId`, `DELETE /:id` |
| `/api/graph` | Member 3 | `GET /:mindMapId/bfs`, `dfs`, `cycles`, `topological-sort`, `learning-sequence`, `dependencies/:nodeId`, `related/:nodeId`, `POST /:mindMapId/validate-prerequisite` |
| `/api/collaboration` | Member 4 | `GET/POST /:mindMapId/collaborators`, `PATCH/DELETE /:mindMapId/collaborators/:userId`, `GET /:mindMapId/activity`, `GET /:mindMapId/export` (NDJSON stream) |
| `/api/comments` | Member 4 | `POST /`, `GET /mindmap/:mindMapId`, `DELETE /:id` |
| `/api/versions` | Member 4 | `POST /:mindMapId`, `GET /:mindMapId`, `POST /:mindMapId/restore/:versionId` |
| `/api/resources` | Member 4 | `POST /` (Multer), `GET /mindmap/:mindMapId`, `GET /:id/download` (`fs.createReadStream`), `DELETE /:id` |
| `/api/progress` | Member 5 | `GET /`, `GET /:mindMapId`, `POST /:mindMapId/complete/:nodeId`, `DELETE /:mindMapId/complete/:nodeId` |
| `/api/analytics` | Member 5 | `GET /overview`, `GET /subjects`, `GET /recommendations/:mindMapId`, `GET /mindmap/:mindMapId` |

---

## 5. Local Setup & Running

### Prerequisites
- Node.js 20+ (verified on v24.19.0)
- MongoDB Atlas cluster with a restricted `readWrite` database user on `mindmap_academy`

### Environment Configuration
Copy `.env.example` to `.env` and fill in your MongoDB Atlas URI and JWT secret:
```powershell
Copy-Item .env.example .env
```

### Install & Run
```powershell
# 1. Install backend dependencies
npm install

# 2. Install frontend dependencies
npm --prefix client install

# 3. Start backend API (Terminal 1)
npm run dev

# 4. Start React frontend (Terminal 2)
npm --prefix client run dev
```

### Automated Tests & Frontend Build
```powershell
# Run all 6 backend test suites (34 tests) against MongoDB Atlas
npm test

# Verify production React bundle
npm --prefix client run build
```

---

## 6. Additional Documentation
- **Complete 63-Endpoint API Contracts:** [docs/API_CONTRACTS.md](docs/API_CONTRACTS.md)
- **Postman Collection (63 Requests + Assertions):** [docs/mindmap-academy.postman_collection.json](docs/mindmap-academy.postman_collection.json)
- **MongoDB Atlas Setup & Security Checklist:** [docs/ATLAS_AND_SECURITY.md](docs/ATLAS_AND_SECURITY.md)
- **Testing Guide & Coverage Matrix:** [docs/TESTING_GUIDE.md](docs/TESTING_GUIDE.md)
- **5-Member Contribution & Evaluation Q&A:** [docs/EVALUATION_GUIDE.md](docs/EVALUATION_GUIDE.md)
