const Subject = require('../models/Subject');
const MindMap = require('../models/MindMap');
const AppError = require('../utils/AppError');
const { sendSuccess, sendCreated } = require('../utils/apiResponse');
const {
  sanitizePagination,
  parseStringQueryParam,
  buildSafeSearchRegex,
} = require('../utils/validators');

/**
 * POST /api/subjects (Teacher or Admin)
 */
const createSubject = async (req, res, next) => {
  try {
    const { name, description, category } = req.body;
    if (!name || !category) {
      return next(new AppError('Subject name and category are required', 422));
    }

    const existing = await Subject.findOne({ name: new RegExp(`^${name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
    if (existing) {
      return next(new AppError('A subject with this name already exists', 409));
    }

    const subject = await Subject.create({
      name: name.trim(),
      description: description ? description.trim() : '',
      category: category.trim(),
      creatorId: req.user._id,
    });

    return sendCreated(res, {
      message: 'Subject created successfully',
      data: { subject },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/subjects
 * Supports pagination, category filter, and text search.
 */
const getSubjects = async (req, res, next) => {
  try {
    const { page, limit, skip } = sanitizePagination(req.query);
    const filter = {};

    const category = parseStringQueryParam(req.query.category, 'category');
    const search = parseStringQueryParam(req.query.search, 'search');

    if (category) {
      filter.category = new RegExp(`^${category.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    }

    if (search) {
      const regex = buildSafeSearchRegex(search);
      filter.$or = [{ name: regex }, { description: regex }, { category: regex }];
    }

    const [subjectsRaw, total] = await Promise.all([
      Subject.find(filter).populate('creatorId', 'name email role').sort({ isPredefined: -1, name: 1 }).skip(skip).limit(limit).lean(),
      Subject.countDocuments(filter),
    ]);

    const subjectIds = subjectsRaw.map((s) => s._id);
    const mapCountsAgg = await MindMap.aggregate([
      { $match: { subjectId: { $in: subjectIds } } },
      { $group: { _id: '$subjectId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(mapCountsAgg.map((c) => [c._id.toString(), c.count]));

    const subjects = subjectsRaw.map((s) => ({
      ...s,
      topicCount: Array.isArray(s.topics) ? s.topics.length : 0,
      mindMapCount: countMap.get(s._id.toString()) || 0,
    }));

    return sendSuccess(res, {
      message: 'Subjects retrieved successfully',
      data: { subjects },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/subjects/public
 * Unauthenticated endpoint for the Landing Page subject showcase.
 */
const getPublicSubjects = async (req, res, next) => {
  try {
    const { page, limit, skip } = sanitizePagination({ ...req.query, limit: req.query.limit || 27 });
    const filter = {};
    const category = parseStringQueryParam(req.query.category, 'category');
    if (category) {
      filter.category = new RegExp(`^${category.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    }
    const [subjectsRaw, total] = await Promise.all([
      Subject.find(filter).select('name slug description category icon topics isPredefined').sort({ isPredefined: -1, name: 1 }).skip(skip).limit(limit).lean(),
      Subject.countDocuments(filter),
    ]);
    const subjects = subjectsRaw.map((s) => ({
      ...s,
      topicCount: Array.isArray(s.topics) ? s.topics.length : 0,
    }));
    return sendSuccess(res, {
      message: 'Public subjects retrieved successfully',
      data: { subjects },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/subjects/:id
 */
const getSubjectById = async (req, res, next) => {
  try {
    const subject = await Subject.findById(req.params.id).populate('creatorId', 'name email role').lean();
    if (!subject) {
      return next(new AppError('Subject not found', 404));
    }

    const mapFilter = {
      subjectId: subject._id,
      $or: [
        { ownerId: req.user._id },
        { 'collaborators.userId': req.user._id },
        { visibility: 'public' },
      ],
    };
    const relatedMindMaps = await MindMap.find(mapFilter)
      .select('title description visibility publicationStatus updatedAt ownerId')
      .sort({ updatedAt: -1 })
      .lean();

    return sendSuccess(res, {
      message: 'Subject retrieved successfully',
      data: {
        subject: {
          ...subject,
          topicCount: Array.isArray(subject.topics) ? subject.topics.length : 0,
          mindMapCount: relatedMindMaps.length,
        },
        relatedMindMaps,
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PUT /api/subjects/:id (Creator or Admin)
 */
const updateSubject = async (req, res, next) => {
  try {
    const subject = await Subject.findById(req.params.id);
    if (!subject) {
      return next(new AppError('Subject not found', 404));
    }

    if (req.user.role !== 'admin' && !subject.creatorId.equals(req.user._id)) {
      return next(new AppError('Only the subject creator or an admin can update this subject', 403));
    }

    const { name, description, category } = req.body;
    if (name !== undefined) subject.name = name.trim();
    if (description !== undefined) subject.description = description.trim();
    if (category !== undefined) subject.category = category.trim();

    await subject.save();

    return sendSuccess(res, {
      message: 'Subject updated successfully',
      data: { subject },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/subjects/:id (Creator or Admin, blocked if mind maps reference it)
 */
const deleteSubject = async (req, res, next) => {
  try {
    const subject = await Subject.findById(req.params.id);
    if (!subject) {
      return next(new AppError('Subject not found', 404));
    }

    if (req.user.role !== 'admin' && !subject.creatorId.equals(req.user._id)) {
      return next(new AppError('Only the subject creator or an admin can delete this subject', 403));
    }

    const inUse = await MindMap.exists({ subjectId: subject._id });
    if (inUse) {
      return next(new AppError('Cannot delete subject while mind maps are linked to it', 409));
    }

    await subject.deleteOne();

    return sendSuccess(res, {
      message: 'Subject deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createSubject,
  getSubjects,
  getPublicSubjects,
  getSubjectById,
  updateSubject,
  deleteSubject,
};
