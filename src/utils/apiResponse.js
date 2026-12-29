/**
 * Standardized JSON response helpers so all 5 team members return a
 * uniform API envelope across every endpoint.
 */
const sendSuccess = (res, { statusCode = 200, message = 'Success', data = null, meta = null } = {}) => {
  const payload = {
    success: true,
    message,
  };

  if (data !== null) {
    payload.data = data;
  }

  if (meta !== null) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
};

const sendCreated = (res, { message = 'Resource created successfully', data = null } = {}) => {
  return sendSuccess(res, { statusCode: 201, message, data });
};

module.exports = {
  sendSuccess,
  sendCreated,
};
