const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Readable, Transform, pipeline } = require('stream');
const AppError = require('../utils/AppError');
const { getUploadDir } = require('../middleware/uploadMiddleware');

/**
 * Ensures a file path resolves strictly inside the configured upload directory
 * to prevent path traversal attacks.
 */
const resolveSafeUploadPath = (filepath) => {
  const uploadDir = path.resolve(getUploadDir());
  const resolved = path.resolve(filepath);
  if (!resolved.startsWith(uploadDir + path.sep) && resolved !== uploadDir) {
    throw new AppError('Invalid file path', 403);
  }
  return resolved;
};

/**
 * Verifies a file exists on disk asynchronously.
 */
const verifyFileExists = async (filepath) => {
  const safePath = resolveSafeUploadPath(filepath);
  try {
    await fs.promises.access(safePath, fs.constants.R_OK);
    return safePath;
  } catch {
    throw new AppError('Resource file not found on server storage', 404);
  }
};

/**
 * Computes a SHA-256 checksum by streaming Buffer chunks rather than loading
 * the entire file into memory.
 */
const computeFileChecksum = (filepath) => {
  return new Promise((resolve, reject) => {
    const safePath = resolveSafeUploadPath(filepath);
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(safePath);

    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', (err) => reject(err));
  });
};

/**
 * Streams an authorized resource file to the HTTP response using fs.createReadStream.
 */
const streamFileDownload = async (res, resource, next) => {
  try {
    const safePath = await verifyFileExists(resource.filepath);
    const checksum = await computeFileChecksum(safePath);

    res.setHeader('Content-Type', resource.mimeType);
    res.setHeader('Content-Length', resource.size);
    res.setHeader('X-File-SHA256', checksum);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(resource.originalName)}"`
    );

    const readStream = fs.createReadStream(safePath);
    readStream.on('error', (err) => {
      if (!res.headersSent) {
        next(new AppError(`Error streaming file: ${err.message}`, 500));
      } else {
        res.destroy(err);
      }
    });

    readStream.pipe(res);
  } catch (error) {
    next(error);
  }
};

/**
 * Streams a MindMap export as NDJSON using a Readable source + Transform stream + pipeline.
 */
const streamMindMapExport = (res, mindMap, nodes, connections, next) => {
  const items = [
    {
      recordType: 'mindmap',
      id: mindMap._id,
      title: mindMap.title,
      description: mindMap.description,
      category: mindMap.category,
      visibility: mindMap.visibility,
    },
    ...nodes.map((n) => ({
      recordType: 'node',
      id: n._id,
      title: n.title,
      difficulty: n.difficulty,
      category: n.category,
      estimatedMinutes: n.estimatedMinutes,
    })),
    ...connections.map((c) => ({
      recordType: 'connection',
      id: c._id,
      sourceNodeId: c.sourceNodeId,
      targetNodeId: c.targetNodeId,
      relationshipType: c.relationshipType,
    })),
  ];

  let index = 0;
  const readable = new Readable({
    objectMode: true,
    read() {
      if (index < items.length) {
        this.push(items[index]);
        index += 1;
      } else {
        this.push(null);
      }
    },
  });

  // Transform stream converts each JS object into a UTF-8 Buffer NDJSON line
  const ndjsonTransform = new Transform({
    writableObjectMode: true,
    transform(chunk, encoding, callback) {
      const lineBuffer = Buffer.from(`${JSON.stringify(chunk)}\n`, 'utf8');
      callback(null, lineBuffer);
    },
  });

  const safeTitle = (mindMap.title || 'mindmap').replace(/[^a-zA-Z0-9_-]/g, '_');
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.ndjson"`);

  pipeline(readable, ndjsonTransform, res, (err) => {
    if (err && !res.headersSent) {
      next(new AppError(`Failed to stream export: ${err.message}`, 500));
    }
  });
};

/**
 * Inspects actual file header magic bytes to confirm uploaded content matches
 * its declared MIME type (prevents spoofed extensions/MIME headers).
 */
const validateFileMagicBytes = async (filepath, mimeType) => {
  const safePath = resolveSafeUploadPath(filepath);
  const handle = await fs.promises.open(safePath, 'r');
  try {
    const buffer = Buffer.alloc(12);
    const { bytesRead } = await handle.read(buffer, 0, 12, 0);

    let valid = false;
    if (mimeType === 'application/pdf' && bytesRead >= 5) {
      valid = buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    } else if (mimeType === 'image/png' && bytesRead >= 8) {
      valid = buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    } else if (mimeType === 'image/jpeg' && bytesRead >= 3) {
      valid = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    } else if (mimeType === 'image/webp' && bytesRead >= 12) {
      valid =
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    }

    if (!valid) {
      throw new AppError('Uploaded file content does not match its declared file type', 422);
    }
  } finally {
    await handle.close();
  }
};

/**
 * Safely deletes a stored file from disk using fs.promises.unlink.
 */
const deleteFileSafe = async (filepath) => {
  if (!filepath) return;
  try {
    const safePath = resolveSafeUploadPath(filepath);
    await fs.promises.unlink(safePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      throw err;
    }
  }
};

module.exports = {
  resolveSafeUploadPath,
  verifyFileExists,
  validateFileMagicBytes,
  computeFileChecksum,
  streamFileDownload,
  streamMindMapExport,
  deleteFileSafe,
};
