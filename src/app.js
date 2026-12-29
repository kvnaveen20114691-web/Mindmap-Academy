const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');

const { sendSuccess } = require('./utils/apiResponse');
const notFoundMiddleware = require('./middleware/notFoundMiddleware');
const errorMiddleware = require('./middleware/errorMiddleware');
const { sanitizeQueryParams } = require('./middleware/validationMiddleware');

// Route imports
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const subjectRoutes = require('./routes/subjectRoutes');
const mindmapRoutes = require('./routes/mindmapRoutes');
const nodeRoutes = require('./routes/nodeRoutes');
const connectionRoutes = require('./routes/connectionRoutes');
const graphRoutes = require('./routes/graphRoutes');
const collaborationRoutes = require('./routes/collaborationRoutes');
const commentRoutes = require('./routes/commentRoutes');
const versionRoutes = require('./routes/versionRoutes');
const resourceRoutes = require('./routes/resourceRoutes');
const progressRoutes = require('./routes/progressRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

/**
 * Configures and exports the Express application instance without binding a port.
 * Separating app.js from server.js allows automated tests to import `app` directly.
 */
const app = express();

// 1. Security headers
app.use(helmet());

// 2. Controlled Cross-Origin Resource Sharing for the React frontend
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// 3. Body parsers with explicit payload size limit
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(sanitizeQueryParams);

// 4. HTTP request logger in development
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// 5. System health check endpoint (includes live MongoDB connection state)
const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

app.get('/api/health', (req, res) => {
  const dbState = DB_STATES[mongoose.connection.readyState] || 'unknown';
  return sendSuccess(res, {
    message: 'MindMap Academy API is running',
    data: {
      status: 'UP',
      database: dbState,
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
    },
  });
});

// Module routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/mindmaps', mindmapRoutes);
app.use('/api/nodes', nodeRoutes);
app.use('/api/connections', connectionRoutes);
app.use('/api/graph', graphRoutes);
app.use('/api/collaboration', collaborationRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/versions', versionRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/analytics', analyticsRoutes);

// 6. 404 handler and central error middleware (must stay last)
app.use(notFoundMiddleware);
app.use(errorMiddleware);

module.exports = app;
