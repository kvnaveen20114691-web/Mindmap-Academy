const path = require('path');
const dotenv = require('dotenv');

// Load environment variables before importing modules that rely on process.env
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const { seedPredefinedSubjects } = require('./utils/seedSubjects');

const PORT = process.env.PORT || 5000;

let server;

const startServer = async () => {
  try {
    // Establish MongoDB Atlas connection before accepting HTTP traffic
    await connectDB();
    await seedPredefinedSubjects();

    server = app.listen(PORT, () => {
      console.log(`MindMap Academy server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

// Graceful shutdown handlers for unhandled promise rejections, exceptions & OS signals
const shutdown = async (signal) => {
  console.log(`${signal} received. Closing server and database connection...`);
  if (server) {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  } else {
    await disconnectDB();
    process.exit(0);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (err) => {
  console.error('Unhandled Promise Rejection:', err.message);
  if (server) {
    server.close(async () => {
      await disconnectDB();
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err.message);
  process.exit(1);
});

startServer();
