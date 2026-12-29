# MindMap Academy
### Interactive Knowledge Mapping and Learning Management System

**Project Type:** MERN Stack Application  
**Academic Project:** B.Tech – Computer Science and Engineering  
**Repository:** [MindMap Academy](https://github.com/kvnaveen20114691-web/Mindmap-Academy)

---

## 1. Project Overview

MindMap Academy is a web-based learning platform that helps students organize, visualize, and understand academic subjects through interactive mind maps.

The application allows users to create mind maps, connect related concepts, track learning progress, collaborate through comments and resources, and explore predefined academic subjects.

The platform uses MongoDB Atlas for database management and implements secure authentication and role-based authorization.

## 2. Objectives

- Provide an interactive mind-mapping environment.
- Organize academic subjects and learning topics.
- Establish relationships between concepts using graph structures.
- Support collaborative learning.
- Track student learning progress.
- Provide secure user authentication and authorization.

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Authentication | JWT |
| Password Security | bcryptjs |
| Testing | Jest, Supertest |
| API Testing | Postman |
| Version Control | Git, GitHub |

## 4. System Architecture

The application follows a client-server architecture.

```text
          STUDENT / TEACHER / ADMIN
                     |
                     v
              REACT FRONTEND
                (Vite)
                     |
                     v
                REST APIs
                (Express)
                     |
                     v
              MIDDLEWARE
       Authentication / Authorization
              Validation / Errors
                     |
                     v
                CONTROLLERS
                     |
                     v
                 SERVICES
                     |
                     v
              MONGOOSE MODELS
                     |
                     v
                MONGODB ATLAS
```

## 5. Main Modules

### Module 1: Authentication and User Management
- Student registration and login.
- Password hashing using bcryptjs.
- JWT-based authentication.
- Role-based authorization.
- User profile management.

### Module 2: Mind Map Management
- Create, view, update, and delete mind maps.
- Subject-based organization.
- Mind map visibility and publication status.
- Node and connection management.

### Module 3: Knowledge Graph Engine
- Graph-based concept relationships.
- Dependency management.
- Graph traversal and analysis.
- Cycle detection and graph operations.

### Module 4: Collaboration and Resources
- Comments and collaboration features.
- Resource uploads and management.
- Version management.
- Access permissions for mind maps.

### Module 5: Analytics and Recommendations
- Learning progress tracking.
- Analytics and learning statistics.
- Recommendation functionality.
- Student activity monitoring.

## 6. Database Design

The application uses MongoDB Atlas with the database:

`mindmap_academy`

Main collections/models:

1. User
2. Subject
3. MindMap
4. Node
5. Connection
6. Comment
7. Resource
8. Version
9. LearningProgress
10. ActivityLog

Mongoose models define the structure, validation, and relationships between application data.

## 7. Security Implementation

- Password hashing using bcryptjs.
- JWT authentication.
- Protected API routes.
- Role-based access control.
- Input validation and query sanitization.
- Login rate limiting.
- Centralized error handling.
- Environment variables for sensitive configuration.
- File upload validation.

## 8. Installation and Execution

### Prerequisites
- Node.js and npm
- MongoDB Atlas account
- Git
- Code editor such as VS Code

### Clone the repository

```bash
git clone https://github.com/kvnaveen20114691-web/Mindmap-Academy.git
cd Mindmap-Academy
```

### Backend setup

```bash
npm install
```

Create a `.env` file using `.env.example` and configure the required environment variables.

Start the backend:

```bash
npm run dev
```

Backend default port: `5000`

### Frontend setup

Open another terminal:

```bash
cd client
npm install
npm run dev
```

Frontend default port: `5173`

## 9. Testing

Backend tests:

```bash
npm test
```

Frontend production build:

```bash
npm --prefix client run build
```

The latest reported verification:
- Backend: 44 tests passed across 7 suites.
- Frontend: Production build completed successfully.

## 10. Team Responsibilities

| Member | Assigned Module |
|---|---|
| Member 1 | Authentication and User Management |
| Member 2 | Mind Map Management |
| Member 3 | Knowledge Graph Engine |
| Member 4 | Collaboration and Resources |
| Member 5 | Analytics and Recommendations |

Each member should document their actual implementation, files modified, and individual contribution.

## 11. Future Enhancements

- Real-time collaborative mind-map editing.
- AI-powered concept recommendations.
- Advanced learning analytics.
- Export mind maps as PDF and images.
- Mobile-friendly learning experience.

## 12. Conclusion

MindMap Academy provides an interactive platform for organizing academic knowledge and improving the learning experience. By combining MERN stack technologies, graph-based structures, secure authentication, and analytics, the application supports structured and collaborative learning.

---

**Project:** MindMap Academy  
**Repository:** https://github.com/kvnaveen20114691-web/Mindmap-Academy