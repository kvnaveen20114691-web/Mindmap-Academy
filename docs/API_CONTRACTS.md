# MindMap Academy — Complete REST API Contracts (63 Endpoints)

All endpoints (except `/api/health`, `/api/auth/register`, and `/api/auth/login`) require `Authorization: Bearer <JWT>`.
Standard envelope:
- **Success:** `{ "success": true, "message": "...", "data": { ... }, "meta": { ... } }`
- **Error:** `{ "success": false, "message": "...", "errors": [ ... ] }`

---

## 0. System (1 Endpoint)
1. **Health Check** | `GET /api/health` | Auth: None | Role: Any | Body: None | `200`: `{ status: "UP", database: "connected" }` | Errors: `500`

---

## 1. Authentication (`/api/auth` — 4 Endpoints, Member 1)
1. **Register User** | `POST /api/auth/register` | Auth: None | Role: Public (`student`/`teacher`) | Body: `{ name, email, password, role?, profile? }` | `201`: `{ user, token }` | Errors: `409` duplicate email, `422` validation / `admin` blocked
2. **Login** | `POST /api/auth/login` | Auth: None (Rate-limited 15/15m) | Role: Active user | Body: `{ email, password }` | `200`: `{ user, token }` | Errors: `401` invalid credentials, `403` suspended, `422` validation, `429` rate limit
3. **Get Current User** | `GET /api/auth/me` | Auth: JWT | Role: Any active | Body: None | `200`: `{ user }` | Errors: `401` missing/invalid/expired/revoked JWT, `403` suspended
4. **Change Password** | `PATCH /api/auth/change-password` | Auth: JWT | Role: Self | Body: `{ currentPassword, newPassword }` | `200`: `{ message }` (increments `tokenVersion` to invalidate old sessions) | Errors: `401` wrong current password, `422` weak/same password

---

## 2. User Management (`/api/users` — 8 Endpoints, Member 1)
1. **Get Own Profile** | `GET /api/users/profile` | Auth: JWT | Role: Self | Body: None | `200`: `{ user }` | Errors: `401`
2. **Update Own Profile** | `PUT /api/users/profile` | Auth: JWT | Role: Self | Body: `{ name?, profile?: { bio?, institution?, avatarUrl?, interests? } }` | `200`: `{ user }` | Errors: `401`, `422`
3. **Search Users** | `GET /api/users/search?q=` | Auth: JWT | Role: Any active | Body: None | `200`: `{ users }` | Errors: `401`
4. **List All Users** | `GET /api/users?page=&limit=&role=&accountStatus=&search=` | Auth: JWT | Role: `admin` | Body: None | `200`: `{ users, meta }` | Errors: `401`, `403`
5. **Get User by ID** | `GET /api/users/:id` | Auth: JWT | Role: `admin` or self | Body: None | `200`: `{ user }` | Errors: `400` invalid ObjectId, `403`, `404`
6. **Update User Role** | `PATCH /api/users/:id/role` | Auth: JWT | Role: `admin` | Body: `{ role: "student"|"teacher"|"admin" }` | `200`: `{ user }` | Errors: `400` self-change/bad ID, `403`, `404`, `422`
7. **Update Account Status** | `PATCH /api/users/:id/status` | Auth: JWT | Role: `admin` | Body: `{ accountStatus: "active"|"suspended" }` | `200`: `{ user }` | Errors: `400`, `403`, `404`, `422`
8. **Delete User** | `DELETE /api/users/:id` | Auth: JWT | Role: `admin` | Body: None | `200`: `{ message }` (removes collaborator & progress records) | Errors: `400`, `403`, `404`

---

## 3. Subjects (`/api/subjects` — 5 Endpoints, Member 2)
1. **List Subjects** | `GET /api/subjects?page=&limit=&category=&search=` | Auth: JWT | Role: Any | Body: None | `200`: `{ subjects, meta }` | Errors: `401`
2. **Get Subject** | `GET /api/subjects/:id` | Auth: JWT | Role: Any | Body: None | `200`: `{ subject }` | Errors: `400`, `404`
3. **Create Subject** | `POST /api/subjects` | Auth: JWT | Role: `teacher`, `admin` | Body: `{ name, category, description? }` | `201`: `{ subject }` | Errors: `403`, `409` duplicate, `422`
4. **Update Subject** | `PUT /api/subjects/:id` | Auth: JWT | Role: Creator or `admin` | Body: `{ name?, category?, description? }` | `200`: `{ subject }` | Errors: `400`, `403`, `404`, `409`
5. **Delete Subject** | `DELETE /api/subjects/:id` | Auth: JWT | Role: Creator or `admin` | Body: None | `200`: `{ message }` | Errors: `400`, `403`, `404`, `409` maps linked

---

## 4. Mind Maps (`/api/mindmaps` — 5 Endpoints, Member 2)
1. **Create Mind Map** | `POST /api/mindmaps` | Auth: JWT | Role: Any | Body: `{ title, subjectId, description?, category?, tags?, visibility?, publicationStatus? }` | `201`: `{ mindMap }` | Errors: `400`, `404` subject missing, `422`
2. **List Mind Maps** | `GET /api/mindmaps?page=&limit=&search=&subjectId=&category=&visibility=&publicationStatus=&mine=&sortBy=&order=` | Auth: JWT | Role: Accessible maps | Body: None | `200`: `{ mindMaps, meta }` | Errors: `400`, `401`
3. **Get Mind Map Detail** | `GET /api/mindmaps/:id` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ mindMap, effectiveRole, nodes, connections }` | Errors: `400`, `403`, `404`
4. **Update Mind Map** | `PUT /api/mindmaps/:id` | Auth: JWT | Role: `editor+` (`owner` for visibility) | Body: `{ title?, description?, subjectId?, category?, tags?, visibility?, publicationStatus? }` | `200`: `{ mindMap }` | Errors: `400`, `403`, `404`
5. **Delete Mind Map** | `DELETE /api/mindmaps/:id` | Auth: JWT | Role: `owner` | Body: None | `200`: `{ message }` (cascades nodes, connections, comments, resources + files, versions, progress) | Errors: `400`, `403`, `404`

---

## 5. Concept Nodes (`/api/nodes` — 5 Endpoints, Member 2)
1. **Create Node** | `POST /api/nodes` | Auth: JWT | Role: `editor+` | Body: `{ mindMapId, title, description?, difficulty?, category?, estimatedMinutes?, position?: { x, y } }` | `201`: `{ node }` (recalculates map progress) | Errors: `400`, `403`, `404`, `422`
2. **List Nodes in Map** | `GET /api/nodes/mindmap/:mindMapId?difficulty=&search=` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ nodes }` | Errors: `400`, `403`, `404`
3. **Get Node** | `GET /api/nodes/:id` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ node }` | Errors: `400`, `403`, `404`
4. **Update Node** | `PUT /api/nodes/:id` | Auth: JWT | Role: `editor+` | Body: `{ title?, description?, difficulty?, category?, estimatedMinutes?, position? }` | `200`: `{ node }` | Errors: `400`, `403`, `404`
5. **Delete Node** | `DELETE /api/nodes/:id` | Auth: JWT | Role: `editor+` | Body: None | `200`: `{ message }` (cascades edges, comments, resources + files, progress recalculation) | Errors: `400`, `403`, `404`

---

## 6. Connections (`/api/connections` — 3 Endpoints, Member 2)
1. **Create Connection** | `POST /api/connections` | Auth: JWT | Role: `editor+` | Body: `{ mindMapId, sourceNodeId, targetNodeId, relationshipType? }` | `201`: `{ connection }` | Errors: `400` cross-map/bad ID, `403`, `404`, `409` duplicate, `422` self-loop or cycle
2. **List Connections in Map** | `GET /api/connections/mindmap/:mindMapId?relationshipType=` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ connections }` | Errors: `400`, `403`, `404`
3. **Delete Connection** | `DELETE /api/connections/:id` | Auth: JWT | Role: `editor+` | Body: None | `200`: `{ message }` | Errors: `400`, `403`, `404`

---

## 7. Knowledge Graph Engine (`/api/graph` — 8 Endpoints, Member 3)
1. **BFS Traversal** | `GET /api/graph/:mindMapId/bfs?startNodeId=&undirected=` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ algorithm, startNode, visitedCount, traversal }` | Errors: `400`, `403`, `404`
2. **DFS Traversal** | `GET /api/graph/:mindMapId/dfs?startNodeId=&undirected=` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ algorithm, startNode, visitedCount, traversal }` | Errors: `400`, `403`, `404`
3. **Cycle Detection** | `GET /api/graph/:mindMapId/cycles` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ hasCycle, isValidDAG, cycleNodes }` | Errors: `400`, `403`, `404`
4. **Topological Sort** | `GET /api/graph/:mindMapId/topological-sort` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ totalNodes, order }` | Errors: `400`, `403`, `404`, `422` cycle present
5. **Learning Sequence** | `GET /api/graph/:mindMapId/learning-sequence?targetNodeId=` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ totalSteps, totalEstimatedMinutes, remainingEstimatedMinutes, sequence }` | Errors: `400`, `403`, `404`, `422`
6. **Check Node Dependencies** | `GET /api/graph/:mindMapId/dependencies/:nodeId` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ targetNode, isReady, directPrerequisites, allPrerequisites, missingPrerequisites }` | Errors: `400`, `403`, `404`
7. **Related Concepts** | `GET /api/graph/:mindMapId/related/:nodeId?maxDepth=` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ targetNode, maxDepth, relatedConcepts }` | Errors: `400`, `403`, `404`
8. **Validate Prerequisite Edge** | `POST /api/graph/:mindMapId/validate-prerequisite` | Auth: JWT | Role: `viewer+` | Body: `{ sourceNodeId, targetNodeId, relationshipType? }` | `200`: `{ valid: true, cyclePath: [] }` | Errors: `400`, `403`, `422` cycle detected

---

## 8. Collaboration (`/api/collaboration` — 6 Endpoints, Member 4)
1. **List Collaborators** | `GET /api/collaboration/:mindMapId/collaborators` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ owner, visibility, collaborators }` | Errors: `400`, `403`, `404`
2. **Add/Update Collaborator** | `POST /api/collaboration/:mindMapId/collaborators` | Auth: JWT | Role: `owner` | Body: `{ userId? | email?, role: "viewer"|"editor" }` | `200`: `{ collaborators }` | Errors: `400`, `403`, `404`, `422`
3. **Update Collaborator Role** | `PATCH /api/collaboration/:mindMapId/collaborators/:userId` | Auth: JWT | Role: `owner` | Body: `{ role: "viewer"|"editor" }` | `200`: `{ collaborators }` | Errors: `400`, `403`, `404`, `422`
4. **Remove Collaborator** | `DELETE /api/collaboration/:mindMapId/collaborators/:userId` | Auth: JWT | Role: `owner` | Body: None | `200`: `{ collaborators }` | Errors: `400`, `403`, `404`
5. **Get Activity Logs** | `GET /api/collaboration/:mindMapId/activity?page=&limit=` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ logs, meta }` | Errors: `400`, `403`, `404`
6. **Stream NDJSON Export** | `GET /api/collaboration/:mindMapId/export` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `application/x-ndjson` stream | Errors: `400`, `403`, `404`, `500`

---

## 9. Comments (`/api/comments` — 3 Endpoints, Member 4)
1. **Create Comment** | `POST /api/comments` | Auth: JWT | Role: `viewer+` | Body: `{ mindMapId, nodeId?, content }` | `201`: `{ comment }` | Errors: `400`, `403`, `404`, `422`
2. **List Map Comments** | `GET /api/comments/mindmap/:mindMapId?nodeId=&page=&limit=` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ comments, meta }` | Errors: `400`, `403`, `404`
3. **Delete Comment** | `DELETE /api/comments/:id` | Auth: JWT | Role: Author or `owner` | Body: None | `200`: `{ message }` | Errors: `400`, `403`, `404`

---

## 10. Version History (`/api/versions` — 3 Endpoints, Member 4)
1. **Save Version Snapshot** | `POST /api/versions/:mindMapId` | Auth: JWT | Role: `editor+` | Body: `{ changeSummary? }` | `201`: `{ version }` | Errors: `400`, `403`, `404`
2. **List Versions** | `GET /api/versions/:mindMapId` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ versions }` | Errors: `400`, `403`, `404`
3. **Restore Version (Transactional)** | `POST /api/versions/:mindMapId/restore/:versionId` | Auth: JWT | Role: `owner` | Body: None | `200`: `{ mindMap, restoredNodesCount, restoredConnectionsCount }` | Errors: `400`, `403`, `404`

---

## 11. Resources & File Streams (`/api/resources` — 4 Endpoints, Member 4)
1. **Upload Resource** | `POST /api/resources` | Auth: JWT | Role: `editor+` | Body: `multipart/form-data` (`mindMapId`, `nodeId?`, `title?`, `file`) | `201`: `{ resource, sha256 }` | Errors: `400` missing/oversized, `403`, `404`, `422` bad type or magic bytes
2. **List Resources** | `GET /api/resources/mindmap/:mindMapId?nodeId=` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ resources }` | Errors: `400`, `403`, `404`
3. **Stream Download** | `GET /api/resources/:id/download` | Auth: JWT | Role: `viewer+` | Body: None | `200`: Binary stream + `X-File-SHA256` | Errors: `400`, `403`, `404`
4. **Delete Resource** | `DELETE /api/resources/:id` | Auth: JWT | Role: Uploader or `owner` | Body: None | `200`: `{ message }` | Errors: `400`, `403`, `404`

---

## 12. Learning Progress (`/api/progress` — 4 Endpoints, Member 5)
1. **List User Progress** | `GET /api/progress?subjectId=&minProgress=&maxProgress=&search=` | Auth: JWT | Role: Self | Body: None | `200`: `{ overview, records }` | Errors: `401`
2. **Get Map Progress Detail** | `GET /api/progress/:mindMapId` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ totalConcepts, completedCount, incompleteCount, progressPercentage, completedConcepts, incompleteConcepts }` | Errors: `400`, `403`, `404`
3. **Mark Concept Complete** | `POST /api/progress/:mindMapId/complete/:nodeId` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ progress }` | Errors: `400`, `403`, `404`
4. **Mark Concept Incomplete** | `DELETE /api/progress/:mindMapId/complete/:nodeId` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ progress }` | Errors: `400`, `403`, `404`

---

## 13. Learning Analytics & Recommendations (`/api/analytics` — 4 Endpoints, Member 5)
1. **User Analytics Overview** | `GET /api/analytics/overview?subjectId=&search=` | Auth: JWT | Role: Self | Body: None | `200`: `{ overview, records }` | Errors: `401`
2. **Subject-Wise Report** | `GET /api/analytics/subjects` | Auth: JWT | Role: Self | Body: None | `200`: `{ reports }` | Errors: `401`
3. **Map Recommendations** | `GET /api/analytics/recommendations/:mindMapId` | Auth: JWT | Role: `viewer+` | Body: None | `200`: `{ recommendedNext, blockedConcepts, progressPercentage }` | Errors: `400`, `403`, `404`
4. **Map Learner Analytics** | `GET /api/analytics/mindmap/:mindMapId` | Auth: JWT | Role: `editor+` | Body: None | `200`: `{ summary, conceptCompletionStats }` | Errors: `400`, `403`, `404`
