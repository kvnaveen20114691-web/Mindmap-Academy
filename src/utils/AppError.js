/**
 * Custom operational error class so controllers and services can throw
 * predictable HTTP errors (e.g., 400, 401, 403, 404, 409, 422) that the
 * central error middleware formats consistently.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, errors = null) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
