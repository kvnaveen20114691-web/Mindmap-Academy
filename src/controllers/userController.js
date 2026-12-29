const User = require('../models/User');
const Subject = require('../models/Subject');
const MindMap = require('../models/MindMap');
const LearningProgress = require('../models/LearningProgress');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/apiResponse');
const {
  sanitizePagination,
  parseStringQueryParam,
  buildSafeSearchRegex,
} = require('../utils/validators');
const { checkMapAccess } = require('../services/collaborationService');

/**
 * GET /api/users/profile
 * Returns the logged-in user's profile.
 */
const getMyProfile = async (req, res) => {
  return sendSuccess(res, {
    message: 'User profile retrieved',
    data: { user: req.user },
  });
};

/**
 * PUT /api/users/profile
 * Updates only safe profile fields for the logged-in user (never role or accountStatus).
 */
const updateMyProfile = async (req, res, next) => {
  try {
    const { name, profile } = req.body;
    const updates = {};

    if (name !== undefined) {
      updates.name = name.trim();
    }

    if (profile !== undefined) {
      const allowedProfile = {};
      if (profile.bio !== undefined) allowedProfile['profile.bio'] = String(profile.bio).trim();
      if (profile.institution !== undefined) allowedProfile['profile.institution'] = String(profile.institution).trim();
      if (profile.avatarUrl !== undefined) allowedProfile['profile.avatarUrl'] = String(profile.avatarUrl).trim();
      if (Array.isArray(profile.interests)) {
        allowedProfile['profile.interests'] = profile.interests.map((item) => String(item).trim()).filter(Boolean);
      }
      Object.assign(updates, allowedProfile);
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );

    if (!updatedUser) {
      return next(new AppError('User not found', 404));
    }

    return sendSuccess(res, {
      message: 'Profile updated successfully',
      data: { user: updatedUser },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/users/search?q=alice
 * Lightweight search used when inviting collaborators to a mind map.
 */
const searchUsers = async (req, res, next) => {
  try {
    const q = parseStringQueryParam(req.query.q, 'q');
    if (!q) {
      return sendSuccess(res, {
        message: 'Users retrieved',
        data: { users: [] },
      });
    }

    const regex = buildSafeSearchRegex(q);
    const users = await User.find({
      accountStatus: 'active',
      $or: [{ name: regex }, { email: regex }],
    })
      .select('_id name email role')
      .limit(15);

    return sendSuccess(res, {
      message: 'Users retrieved',
      data: { users },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/users (Admin only)
 * Paginated list of users with optional role, accountStatus, and search filters.
 */
const getAllUsers = async (req, res, next) => {
  try {
    const { page, limit, skip } = sanitizePagination(req.query);
    const filter = {};

    const role = parseStringQueryParam(req.query.role, 'role');
    const accountStatus = parseStringQueryParam(req.query.accountStatus, 'accountStatus');
    const search = parseStringQueryParam(req.query.search, 'search');

    if (role && ['student', 'teacher', 'admin'].includes(role)) {
      filter.role = role;
    }

    if (accountStatus && ['active', 'suspended'].includes(accountStatus)) {
      filter.accountStatus = accountStatus;
    }

    if (search) {
      const regex = buildSafeSearchRegex(search);
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Users retrieved successfully',
      data: { users },
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/users/:id (Admin or account owner)
 */
const getUserById = async (req, res, next) => {
  try {
    const isSelf = req.user._id.toString() === req.params.id;
    if (!isSelf && req.user.role !== 'admin') {
      return next(new AppError('Access denied. You can only view your own account.', 403));
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return next(new AppError('User not found', 404));
    }

    return sendSuccess(res, {
      message: 'User retrieved successfully',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/users/:id/role (Admin only)
 */
const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['student', 'teacher', 'admin'].includes(role)) {
      return next(new AppError('Role must be student, teacher, or admin', 422));
    }

    if (req.user._id.toString() === req.params.id) {
      return next(new AppError('Administrators cannot change their own role', 400));
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { role } },
      { returnDocument: 'after', runValidators: true }
    );

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    return sendSuccess(res, {
      message: 'User role updated successfully',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/users/:id/status (Admin only)
 */
const updateUserStatus = async (req, res, next) => {
  try {
    const { accountStatus } = req.body;
    if (!['active', 'suspended'].includes(accountStatus)) {
      return next(new AppError('accountStatus must be active or suspended', 422));
    }

    if (req.user._id.toString() === req.params.id) {
      return next(new AppError('Administrators cannot suspend their own account', 400));
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { accountStatus } },
      { returnDocument: 'after', runValidators: true }
    );

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    return sendSuccess(res, {
      message: `User account ${accountStatus}`,
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/users/:id (Admin only)
 */
const deleteUser = async (req, res, next) => {
  try {
    if (req.user._id.toString() === req.params.id) {
      return next(new AppError('Administrators cannot delete their own account', 400));
    }

    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return next(new AppError('User not found', 404));
    }

    await Promise.all([
      MindMap.updateMany(
        { 'collaborators.userId': user._id },
        { $pull: { collaborators: { userId: user._id } } }
      ),
      LearningProgress.deleteMany({ userId: user._id }),
    ]);

    return sendSuccess(res, {
      message: 'User deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
};

const toggleFavoriteSubject = async (req, res, next) => {
  try {
    const { subjectId } = req.params;
    const subjectExists = await Subject.exists({ _id: subjectId });
    if (!subjectExists) {
      return next(new AppError('Subject not found', 404));
    }

    const user = await User.findById(req.user._id);
    if (!user) return next(new AppError('User not found', 404));

    const exists = user.favoriteSubjectIds.some((id) => id.equals(subjectId));
    if (exists) {
      user.favoriteSubjectIds = user.favoriteSubjectIds.filter((id) => !id.equals(subjectId));
    } else {
      user.favoriteSubjectIds.addToSet(subjectId);
    }
    await user.save();

    return sendSuccess(res, {
      message: exists ? 'Removed subject from favorites' : 'Added subject to favorites',
      data: { favoriteSubjectIds: user.favoriteSubjectIds, isFavorite: !exists },
    });
  } catch (error) {
    return next(error);
  }
};

const toggleFavoriteMindMap = async (req, res, next) => {
  try {
    const { mindMapId } = req.params;
    await checkMapAccess(mindMapId, req.user, 'viewer');

    const user = await User.findById(req.user._id);
    if (!user) return next(new AppError('User not found', 404));

    const exists = user.favoriteMindMapIds.some((id) => id.equals(mindMapId));
    if (exists) {
      user.favoriteMindMapIds = user.favoriteMindMapIds.filter((id) => !id.equals(mindMapId));
    } else {
      user.favoriteMindMapIds.addToSet(mindMapId);
    }
    await user.save();

    return sendSuccess(res, {
      message: exists ? 'Removed mind map from favorites' : 'Added mind map to favorites',
      data: { favoriteMindMapIds: user.favoriteMindMapIds, isFavorite: !exists },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getMyProfile,
  updateMyProfile,
  searchUsers,
  getAllUsers,
  getUserById,
  updateUserRole,
  updateUserStatus,
  deleteUser,
  toggleFavoriteSubject,
  toggleFavoriteMindMap,
};
