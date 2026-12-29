const mongoose = require('mongoose');
const LearningProgress = require('../models/LearningProgress');
const Node = require('../models/Node');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const { parseStringQueryParam, buildSafeSearchRegex } = require('../utils/validators');
const { logActivity } = require('../utils/activityLogger');

/**
 * Marks a concept node as completed or incomplete for a user in a mind map
 * and recalculates completion percentage accurately from total map nodes.
 */
const setNodeCompletion = async (userId, mindMapId, nodeId, completed = true) => {
  const node = await Node.findOne({ _id: nodeId, mindMapId });
  if (!node) {
    throw new AppError('Node not found in this mind map', 404);
  }

  let progress = await LearningProgress.findOne({ userId, mindMapId });
  if (!progress) {
    progress = new LearningProgress({
      userId,
      mindMapId,
      completedNodeIds: [],
      progressPercentage: 0,
    });
  }

  const targetIdStr = node._id.toString();
  const alreadyCompleted = progress.completedNodeIds.some((id) => id.toString() === targetIdStr);

  if (completed && !alreadyCompleted) {
    progress.completedNodeIds.push(node._id);
  } else if (!completed && alreadyCompleted) {
    progress.completedNodeIds = progress.completedNodeIds.filter(
      (id) => id.toString() !== targetIdStr
    );
  }

  const totalNodes = await Node.countDocuments({ mindMapId });
  progress.progressPercentage =
    totalNodes === 0 ? 0 : Math.min(100, Math.round((progress.completedNodeIds.length / totalNodes) * 100));
  progress.lastActivity = new Date();

  await progress.save();

  await logActivity({
    userId,
    mindMapId,
    action: completed ? 'COMPLETE_CONCEPT' : 'UNCOMPLETE_CONCEPT',
    resourceType: 'LearningProgress',
    resourceId: progress._id,
    details: `${completed ? 'Completed' : 'Unmarked'} concept "${node.title}" (${progress.progressPercentage}%)`,
  });

  return progress;
};

/**
 * Returns completed and incomplete concepts for a user on a specific mind map.
 */
const getMapProgressDetail = async (userId, mindMapId) => {
  const [nodes, progress] = await Promise.all([
    Node.find({ mindMapId }).sort({ createdAt: 1 }),
    LearningProgress.findOne({ userId, mindMapId }),
  ]);

  const completedSet = new Set(
    (progress ? progress.completedNodeIds : []).map((id) => id.toString())
  );

  const completedConcepts = [];
  const incompleteConcepts = [];

  for (const n of nodes) {
    const summary = {
      _id: n._id,
      title: n.title,
      difficulty: n.difficulty,
      category: n.category,
      estimatedMinutes: n.estimatedMinutes,
    };
    if (completedSet.has(n._id.toString())) {
      completedConcepts.push(summary);
    } else {
      incompleteConcepts.push(summary);
    }
  }

  const totalConcepts = nodes.length;
  const completedCount = completedConcepts.length;
  const progressPercentage =
    totalConcepts === 0 ? 0 : Math.min(100, Math.round((completedCount / totalConcepts) * 100));

  return {
    mindMapId,
    totalConcepts,
    completedCount,
    incompleteCount: incompleteConcepts.length,
    progressPercentage,
    lastActivity: progress ? progress.lastActivity : null,
    completedConcepts,
    incompleteConcepts,
  };
};

/**
 * Uses a MongoDB Aggregation Pipeline to list and filter a user's progress across mind maps.
 */
const getUserProgressSummary = async (userId, query = {}) => {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const pipeline = [
    { $match: { userId: userObjectId } },
    {
      $lookup: {
        from: 'mindmaps',
        localField: 'mindMapId',
        foreignField: '_id',
        as: 'mindMap',
      },
    },
    { $unwind: '$mindMap' },
    {
      $lookup: {
        from: 'subjects',
        localField: 'mindMap.subjectId',
        foreignField: '_id',
        as: 'subject',
      },
    },
    { $unwind: { path: '$subject', preserveNullAndEmptyArrays: true } },
  ];

  const postMatch = {};
  if (query.subjectId && mongoose.Types.ObjectId.isValid(query.subjectId)) {
    postMatch['mindMap.subjectId'] = new mongoose.Types.ObjectId(query.subjectId);
  }
  if (query.minProgress !== undefined || query.maxProgress !== undefined) {
    postMatch.progressPercentage = {};
    if (query.minProgress !== undefined) postMatch.progressPercentage.$gte = Number(query.minProgress) || 0;
    if (query.maxProgress !== undefined) postMatch.progressPercentage.$lte = Number(query.maxProgress) || 100;
  }
  const search = parseStringQueryParam(query.search, 'search');
  if (search) {
    postMatch['mindMap.title'] = buildSafeSearchRegex(search);
  }

  if (Object.keys(postMatch).length > 0) {
    pipeline.push({ $match: postMatch });
  }

  pipeline.push(
    {
      $project: {
        _id: 1,
        mindMapId: '$mindMap._id',
        mindMapTitle: '$mindMap.title',
        category: '$mindMap.category',
        subjectId: '$subject._id',
        subjectName: '$subject.name',
        completedCount: { $size: '$completedNodeIds' },
        progressPercentage: 1,
        lastActivity: 1,
      },
    },
    { $sort: { lastActivity: -1 } }
  );

  const records = await LearningProgress.aggregate(pipeline);

  const totalMapsStarted = records.length;
  const completedMaps = records.filter((r) => r.progressPercentage === 100).length;
  const averageProgress =
    totalMapsStarted === 0
      ? 0
      : Math.round(records.reduce((sum, r) => sum + r.progressPercentage, 0) / totalMapsStarted);

  return {
    overview: {
      totalMapsStarted,
      completedMaps,
      inProgressMaps: totalMapsStarted - completedMaps,
      averageProgress,
    },
    records,
  };
};

/**
 * MongoDB Aggregation Pipeline generating subject-wise learning progress reports.
 */
const getSubjectWiseReport = async (userId) => {
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const report = await LearningProgress.aggregate([
    { $match: { userId: userObjectId } },
    {
      $lookup: {
        from: 'mindmaps',
        localField: 'mindMapId',
        foreignField: '_id',
        as: 'mindMap',
      },
    },
    { $unwind: '$mindMap' },
    {
      $lookup: {
        from: 'subjects',
        localField: 'mindMap.subjectId',
        foreignField: '_id',
        as: 'subject',
      },
    },
    { $unwind: '$subject' },
    {
      $group: {
        _id: '$subject._id',
        subjectName: { $first: '$subject.name' },
        subjectCategory: { $first: '$subject.category' },
        mapsStarted: { $sum: 1 },
        completedMaps: {
          $sum: { $cond: [{ $eq: ['$progressPercentage', 100] }, 1, 0] },
        },
        averageProgress: { $avg: '$progressPercentage' },
        totalConceptsCompleted: { $sum: { $size: '$completedNodeIds' } },
        lastStudied: { $max: '$lastActivity' },
      },
    },
    {
      $project: {
        _id: 0,
        subjectId: '$_id',
        subjectName: 1,
        subjectCategory: 1,
        mapsStarted: 1,
        completedMaps: 1,
        averageProgress: { $round: ['$averageProgress', 1] },
        totalConceptsCompleted: 1,
        lastStudied: 1,
      },
    },
    { $sort: { averageProgress: -1, subjectName: 1 } },
  ]);

  return report;
};

/**
 * Map-wide learner analytics for teachers/owners using MongoDB Aggregation.
 */
const getMapLearnerAnalytics = async (mindMapId) => {
  const mapObjectId = new mongoose.Types.ObjectId(mindMapId);

  const [summary] = await LearningProgress.aggregate([
    { $match: { mindMapId: mapObjectId } },
    {
      $group: {
        _id: '$mindMapId',
        totalLearners: { $sum: 1 },
        averageProgress: { $avg: '$progressPercentage' },
        completedLearners: {
          $sum: { $cond: [{ $eq: ['$progressPercentage', 100] }, 1, 0] },
        },
      },
    },
    {
      $project: {
        _id: 0,
        totalLearners: 1,
        completedLearners: 1,
        averageProgress: { $round: ['$averageProgress', 1] },
      },
    },
  ]);

  const conceptStats = await LearningProgress.aggregate([
    { $match: { mindMapId: mapObjectId } },
    { $unwind: '$completedNodeIds' },
    {
      $group: {
        _id: '$completedNodeIds',
        completions: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: 'nodes',
        localField: '_id',
        foreignField: '_id',
        as: 'node',
      },
    },
    { $unwind: '$node' },
    {
      $project: {
        _id: 0,
        nodeId: '$_id',
        title: '$node.title',
        difficulty: '$node.difficulty',
        completions: 1,
      },
    },
    { $sort: { completions: -1 } },
  ]);

  return {
    summary: summary || { totalLearners: 0, completedLearners: 0, averageProgress: 0 },
    conceptCompletionStats: conceptStats,
  };
};

/**
 * Recalculates progressPercentage for all LearningProgress records on a MindMap
 * after nodes are added, deleted, or restored.
 */
const recalculateMapProgress = async (mindMapId) => {
  const existingNodes = await Node.find({ mindMapId }).select('_id');
  const validNodeIds = new Set(existingNodes.map((n) => n._id.toString()));
  const totalNodes = validNodeIds.size;

  const progressDocs = await LearningProgress.find({ mindMapId });
  await Promise.all(
    progressDocs.map(async (doc) => {
      doc.completedNodeIds = doc.completedNodeIds.filter((id) =>
        validNodeIds.has(id.toString())
      );
      doc.progressPercentage =
        totalNodes === 0
          ? 0
          : Math.min(100, Math.round((doc.completedNodeIds.length / totalNodes) * 100));
      await doc.save();
    })
  );
};

/**
 * Returns recent activity logs and 7-day daily activity counts for a user.
 */
const getUserActivitySummary = async (userId) => {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const [recentActivities, dailyAgg] = await Promise.all([
    ActivityLog.find({ userId: userObjectId })
      .populate('mindMapId', 'title')
      .sort({ timestamp: -1 })
      .limit(20)
      .lean(),
    ActivityLog.aggregate([
      { $match: { userId: userObjectId, timestamp: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
          actions: { $sum: 1 },
          completions: {
            $sum: { $cond: [{ $eq: ['$action', 'COMPLETE_CONCEPT'] }, 1, 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const countMap = new Map(dailyAgg.map((d) => [d._id, d]));
  const weeklyActivity = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(sevenDaysAgo);
    d.setDate(sevenDaysAgo.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    const entry = countMap.get(key);
    weeklyActivity.push({
      date: key,
      day: label,
      actions: entry ? entry.actions : 0,
      completions: entry ? entry.completions : 0,
    });
  }

  return { recentActivities, weeklyActivity };
};

module.exports = {
  setNodeCompletion,
  getMapProgressDetail,
  getUserProgressSummary,
  getSubjectWiseReport,
  getMapLearnerAnalytics,
  recalculateMapProgress,
  getUserActivitySummary,
};
