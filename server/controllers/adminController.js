import User from '../models/User.js';
import Quiz from '../models/Quiz.js';
import QuizAttempt from '../models/QuizAttempt.js';
import LiveSession from '../models/LiveSession.js';
import LiveAttempt from '../models/LiveAttempt.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Get platform-wide admin statistics
// @route   GET /api/admin/stats
// @access  Private (admin)
export const getAdminStats = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalStudents,
      totalHosts,
      activeHosts,
      totalQuizzes,
      publishedQuizzes,
      totalAttempts,
      totalLiveSessions,
      totalLiveAttempts,
      avgScoreAgg
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'host' }),
      User.countDocuments({ role: 'host', isActive: true }),
      Quiz.countDocuments(),
      Quiz.countDocuments({ isPublished: true }),
      QuizAttempt.countDocuments(),
      LiveSession.countDocuments(),
      LiveAttempt.countDocuments(),
      QuizAttempt.aggregate([
        {
          $group: {
            _id: null,
            avgPercentage: { $avg: '$percentage' }
          }
        }
      ])
    ]);

    res.json({
      success: true,
      data: {
        totalUsers,
        totalStudents,
        totalHosts,
        activeHosts,
        inactiveHosts: totalHosts - activeHosts,
        totalQuizzes,
        publishedQuizzes,
        totalAttempts,
        totalLiveSessions,
        totalLiveAttempts,
        avgPlatformPercentage:
          Math.round(((avgScoreAgg[0]?.avgPercentage || 0)) * 10) / 10
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List all host accounts with quiz & session counts
// @route   GET /api/admin/hosts
// @access  Private (admin)
export const getHosts = async (req, res, next) => {
  try {
    const { search = '', status = '' } = req.query;
    const match = { role: 'host' };

    if (status === 'active') match.isActive = true;
    if (status === 'inactive') match.isActive = false;

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      match.$or = [{ name: regex }, { email: regex }];
    }

    const hosts = await User.aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: 'quizzes',
          localField: '_id',
          foreignField: 'createdBy',
          as: 'quizzes'
        }
      },
      {
        $lookup: {
          from: 'livesessions',
          localField: '_id',
          foreignField: 'host',
          as: 'liveSessions'
        }
      },
      {
        $project: {
          password: 0
        }
      },
      {
        $addFields: {
          quizCount: { $size: '$quizzes' },
          liveSessionCount: { $size: '$liveSessions' }
        }
      },
      {
        $project: {
          quizzes: 0,
          liveSessions: 0
        }
      }
    ]);

    res.json({
      success: true,
      data: hosts
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a host account as admin
// @route   POST /api/admin/hosts
// @access  Private (admin)
export const createHost = async (req, res, next) => {
  try {
    const { name, email, password, isActive = true } = req.body;

    if (!name || !email || !password) {
      res.status(400);
      throw new Error('Name, email, and password are required');
    }

    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) {
      res.status(400);
      throw new Error('An account with this email already exists');
    }

    const host = await User.create({
      name,
      email,
      password,
      role: 'host',
      isActive: Boolean(isActive)
    });

    res.status(201).json({
      success: true,
      message: 'Host account created successfully',
      data: {
        _id: host._id,
        name: host.name,
        email: host.email,
        role: host.role,
        isActive: host.isActive,
        createdAt: host.createdAt,
        quizCount: 0,
        liveSessionCount: 0
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle host active status
// @route   PATCH /api/admin/hosts/:id/toggle
// @access  Private (admin)
export const toggleHostStatus = async (req, res, next) => {
  try {
    const host = await User.findOne({ _id: req.params.id, role: 'host' });

    if (!host) {
      res.status(404);
      throw new Error('Host account not found');
    }

    host.isActive = !host.isActive;
    await host.save();

    res.json({
      success: true,
      message: `Host ${host.isActive ? 'activated' : 'deactivated'} successfully`,
      data: {
        _id: host._id,
        name: host.name,
        email: host.email,
        role: host.role,
        isActive: host.isActive
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a host account
// @route   DELETE /api/admin/hosts/:id
// @access  Private (admin)
export const deleteHost = async (req, res, next) => {
  try {
    const host = await User.findOne({ _id: req.params.id, role: 'host' });

    if (!host) {
      res.status(404);
      throw new Error('Host account not found');
    }

    await host.deleteOne();

    res.json({
      success: true,
      message: 'Host account deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get global completed quiz attempts (paginated)
// @route   GET /api/admin/attempts
// @access  Private (admin)
export const getGlobalAttempts = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search = '' } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(50, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    let filter = {};
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      const [matchingUsers, matchingQuizzes] = await Promise.all([
        User.find({ $or: [{ name: regex }, { email: regex }] }).select('_id'),
        Quiz.find({ $or: [{ title: regex }, { subject: regex }] }).select('_id')
      ]);

      filter.$or = [
        { student: { $in: matchingUsers.map((u) => u._id) } },
        { quiz: { $in: matchingQuizzes.map((q) => q._id) } }
      ];
    }

    const [attempts, total] = await Promise.all([
      QuizAttempt.find(filter)
        .populate('student', 'name email')
        .populate('quiz', 'title subject category difficulty')
        .sort({ completedAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      QuizAttempt.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: attempts,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum))
      }
    });
  } catch (error) {
    next(error);
  }
};
