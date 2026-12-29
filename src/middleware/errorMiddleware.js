/**
 * Central Express error-handling middleware.
 * Express recognizes this as an error handler because it accepts 4 parameters: (err, req, res, next).
 * Never leaks stack traces in production responses.
 */
const errorMiddleware = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let errors = err.errors || null;

  // Handle malformed JSON request bodies sent by clients
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON payload in request body';
  }

  // Handle Mongoose invalid ObjectId errors (prepared for Phase 4+)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // Handle Mongoose duplicate key errors (e.g., duplicate email)
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyValue || {})[0] || 'field';
    message = `Duplicate value for ${duplicateField}`;
  }

  // Handle Mongoose schema validation errors
  if (err.name === 'ValidationError') {
    statusCode = 422;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  if (process.env.NODE_ENV === 'development') {
    if (statusCode >= 500) {
      console.error(`[ERROR] ${statusCode} - ${message}`, err.stack);
    } else {
      console.warn(`[WARN] ${statusCode} - ${message}`);
    }
  }

  const response = {
    success: false,
    message,
  };

  if (errors) {
    response.errors = errors;
  }

  res.status(statusCode).json(response);
};

module.exports = errorMiddleware;
