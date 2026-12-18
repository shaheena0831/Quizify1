import mongoose from 'mongoose';
import Quiz from '../models/Quiz.js';
import QuizAttempt from '../models/QuizAttempt.js';
import LiveSession from '../models/LiveSession.js';
import LiveAttempt from '../models/LiveAttempt.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const shuffleArray = (items) => {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// @desc    Get quizzes (catalog or host's own)
// @route   GET /api/quizzes
// @access  Private
export const getQuizzes = async (req, res, next) => {
  try {
    const {
      search = '',
      subject = '',
      category = '',
      difficulty = '',
      mine = 'false',
      page = 1,
      limit = 9
    } = req.query;

    const filter = {};
    const isHostMine = mine === 'true' && (req.user.role === 'host' || req.user.role === 'admin');

    if (isHostMine) {
      if (req.user.role === 'host') {
        filter.createdBy = req.user._id;
      }
    } else {
      filter.isPublished = true;
    }

    if (subject) filter.subject = subject;
    if (category) filter.category = category;
    if (difficulty) filter.difficulty = difficulty;

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { title: regex },
        { description: regex },
        { subject: regex },
        { category: regex }
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(50, parseInt(limit, 10) || 9));
    const skip = (pageNum - 1) * limitNum;

    const baseFilterForFacet = isHostMine && req.user.role === 'host'
      ? { createdBy: req.user._id }
      : { isPublished: true };

    const [quizzes, total, subjects, categories] = await Promise.all([
      Quiz.find(filter)
        .select('-questions.correctOptionIndex')
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Quiz.countDocuments(filter),
      Quiz.distinct('subject', baseFilterForFacet),
      Quiz.distinct('category', baseFilterForFacet)
    ]);

    const formatted = quizzes.map((q) => ({
      ...q,
      questionCount: Array.isArray(q.questions) ? q.questions.length : 0,
      questions: undefined
    }));

    res.json({
      success: true,
      data: formatted,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum))
      },
      filters: {
        subjects: subjects.sort(),
        categories: categories.sort()
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single quiz (hides correctOptionIndex for students or take mode)
// @route   GET /api/quizzes/:id
// @access  Private
export const getQuizById = async (req, res, next) => {
  try {
    const { mode = 'view', randomize = 'false' } = req.query;
    const quiz = await Quiz.findById(req.params.id)
      .populate('createdBy', 'name email')
      .lean();

    if (!quiz) {
      res.status(404);
      throw new Error('Quiz not found');
    }

    const isOwner = quiz.createdBy?._id?.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    const canSeeAnswers = (isOwner || isAdmin) && mode !== 'take';

    if (!quiz.isPublished && !isOwner && !isAdmin) {
      res.status(403);
      throw new Error('This quiz is not currently published');
    }

    let questions = quiz.questions || [];
    if (!canSeeAnswers) {
      questions = questions.map(({ correctOptionIndex, ...rest }) => rest);
    }

    if (randomize === 'true' && mode === 'take') {
      questions = shuffleArray(questions);
    }

    res.json({
      success: true,
      data: {
        ...quiz,
        questions
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new quiz
// @route   POST /api/quizzes
// @access  Private (host, admin)
export const createQuiz = async (req, res, next) => {
  try {
    const {
      title,
      description = '',
      subject,
      category,
      difficulty = 'Medium',
      questions,
      isPublished = true
    } = req.body;

    if (!Array.isArray(questions) || questions.length === 0) {
      res.status(400);
      throw new Error('Please add at least one question');
    }

    const sanitizedQuestions = questions.map((q) => ({
      questionText: q.questionText?.trim(),
      options: Array.isArray(q.options) ? q.options.map((opt) => String(opt).trim()) : [],
      correctOptionIndex: Number(q.correctOptionIndex),
      marks: Number(q.marks) || 1,
      difficulty: q.difficulty || difficulty || 'Medium'
    }));

    const quiz = await Quiz.create({
      title,
      description,
      subject,
      category,
      difficulty,
      createdBy: req.user._id,
      questions: sanitizedQuestions,
      isPublished: Boolean(isPublished)
    });

    res.status(201).json({
      success: true,
      message: 'Quiz created successfully',
      data: quiz
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a quiz
// @route   PUT /api/quizzes/:id
// @access  Private (host owner, admin)
export const updateQuiz = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);

    if (!quiz) {
      res.status(404);
      throw new Error('Quiz not found');
    }

    if (
      quiz.createdBy?.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      res.status(403);
      throw new Error('Not authorized to update this quiz');
    }

    const {
      title,
      description,
      subject,
      category,
      difficulty,
      questions,
      isPublished
    } = req.body;

    if (title !== undefined) quiz.title = title;
    if (description !== undefined) quiz.description = description;
    if (subject !== undefined) quiz.subject = subject;
    if (category !== undefined) quiz.category = category;
    if (difficulty !== undefined) quiz.difficulty = difficulty;
    if (isPublished !== undefined) quiz.isPublished = Boolean(isPublished);

    if (questions !== undefined) {
      if (!Array.isArray(questions) || questions.length === 0) {
        res.status(400);
        throw new Error('A quiz must contain at least one question');
      }
      quiz.questions = questions.map((q) => ({
        ...(q._id ? { _id: q._id } : {}),
        questionText: q.questionText?.trim(),
        options: Array.isArray(q.options) ? q.options.map((opt) => String(opt).trim()) : [],
        correctOptionIndex: Number(q.correctOptionIndex),
        marks: Number(q.marks) || 1,
        difficulty: q.difficulty || quiz.difficulty || 'Medium'
      }));
    }

    const updated = await quiz.save();

    res.json({
      success: true,
      message: 'Quiz updated successfully',
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a quiz
// @route   DELETE /api/quizzes/:id
// @access  Private (host owner, admin)
export const deleteQuiz = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);

    if (!quiz) {
      res.status(404);
      throw new Error('Quiz not found');
    }

    if (
      quiz.createdBy?.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      res.status(403);
      throw new Error('Not authorized to delete this quiz');
    }

    await quiz.deleteOne();

    res.json({
      success: true,
      message: 'Quiz deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Host analytics powered by MongoDB aggregation
// @route   GET /api/quizzes/analytics
// @access  Private (host, admin)
export const getHostAnalytics = async (req, res, next) => {
  try {
    const matchQuiz =
      req.user.role === 'admin'
        ? {}
        : { createdBy: new mongoose.Types.ObjectId(req.user._id) };

    const quizSummaryAgg = await Quiz.aggregate([
      { $match: matchQuiz },
      {
        $project: {
          title: 1,
          subject: 1,
          isPublished: 1,
          questionCount: { $size: '$questions' },
          totalMarks: 1
        }
      },
      {
        $group: {
          _id: null,
          totalQuizzes: { $sum: 1 },
          publishedQuizzes: { $sum: { $cond: ['$isPublished', 1, 0] } },
          totalQuestions: { $sum: '$questionCount' },
          quizIds: { $push: '$_id' }
        }
      }
    ]);

    const summary = quizSummaryAgg[0] || {
      totalQuizzes: 0,
      publishedQuizzes: 0,
      totalQuestions: 0,
      quizIds: []
    };

    const [attemptStatsAgg, topQuizzesAgg, liveStatsAgg] = await Promise.all([
      QuizAttempt.aggregate([
        { $match: { quiz: { $in: summary.quizIds } } },
        {
          $group: {
            _id: null,
            totalAttempts: { $sum: 1 },
            avgPercentage: { $avg: '$percentage' },
            passCount: { $sum: { $cond: [{ $gte: ['$percentage', 50] }, 1, 0] } }
          }
        }
      ]),
      QuizAttempt.aggregate([
        { $match: { quiz: { $in: summary.quizIds } } },
        {
          $group: {
            _id: '$quiz',
            attempts: { $sum: 1 },
            avgPercentage: { $avg: '$percentage' },
            highestPercentage: { $max: '$percentage' }
          }
        },
        { $sort: { attempts: -1, avgPercentage: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'quizzes',
            localField: '_id',
            foreignField: '_id',
            as: 'quizInfo'
          }
        },
        { $unwind: '$quizInfo' },
        {
          $project: {
            _id: 1,
            title: '$quizInfo.title',
            subject: '$quizInfo.subject',
            difficulty: '$quizInfo.difficulty',
            attempts: 1,
            avgPercentage: { $round: ['$avgPercentage', 1] },
            highestPercentage: { $round: ['$highestPercentage', 1] }
          }
        }
      ]),
      LiveSession.aggregate([
        {
          $match:
            req.user.role === 'admin'
              ? {}
              : { host: new mongoose.Types.ObjectId(req.user._id) }
        },
        {
          $group: {
            _id: null,
            totalLiveSessions: { $sum: 1 },
            totalParticipants: { $sum: { $size: '$participants' } }
          }
        }
      ])
    ]);

    const attemptStats = attemptStatsAgg[0] || {
      totalAttempts: 0,
      avgPercentage: 0,
      passCount: 0
    };
    const liveStats = liveStatsAgg[0] || {
      totalLiveSessions: 0,
      totalParticipants: 0
    };
    const totalLiveAttempts = await LiveAttempt.countDocuments({
      quiz: { $in: summary.quizIds }
    });

    res.json({
      success: true,
      data: {
        totalQuizzes: summary.totalQuizzes,
        publishedQuizzes: summary.publishedQuizzes,
        totalQuestions: summary.totalQuestions,
        totalAttempts: attemptStats.totalAttempts,
        avgPercentage: Math.round((attemptStats.avgPercentage || 0) * 10) / 10,
        passRate:
          attemptStats.totalAttempts > 0
            ? Math.round((attemptStats.passCount / attemptStats.totalAttempts) * 1000) / 10
            : 0,
        totalLiveSessions: liveStats.totalLiveSessions,
        totalLiveParticipants: liveStats.totalParticipants,
        totalLiveAttempts,
        topQuizzes: topQuizzesAgg
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all student attempts for a quiz
// @route   GET /api/quizzes/:id/attempts
// @access  Private (host owner, admin)
export const getQuizAttempts = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id).select('title createdBy totalMarks');
    if (!quiz) {
      res.status(404);
      throw new Error('Quiz not found');
    }

    if (
      quiz.createdBy?.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      res.status(403);
      throw new Error('Not authorized to view attempts for this quiz');
    }

    const attempts = await QuizAttempt.find({ quiz: quiz._id })
      .populate('student', 'name email')
      .sort({ completedAt: -1 })
      .lean();

    res.json({
      success: true,
      data: {
        quiz: {
          _id: quiz._id,
          title: quiz.title,
          totalMarks: quiz.totalMarks
        },
        attempts
      }
    });
  } catch (error) {
    next(error);
  }
};
