import Quiz from '../models/Quiz.js';
import LiveSession from '../models/LiveSession.js';
import LiveAttempt from '../models/LiveAttempt.js';

const generateUniquePin = async () => {
  for (let i = 0; i < 15; i++) {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    const exists = await LiveSession.exists({ pin });
    if (!exists) return pin;
  }
  throw new Error('Could not generate a unique 6-digit PIN');
};

// @desc    Create a live quiz session
// @route   POST /api/live
// @access  Private (host, admin)
export const createLiveSession = async (req, res, next) => {
  try {
    const {
      quizId,
      attemptPolicy = 'unlimited',
      questionTimeLimit = 30
    } = req.body;

    if (!quizId) {
      res.status(400);
      throw new Error('Quiz ID is required');
    }

    const quiz = await Quiz.findById(quizId);
    if (!quiz) {
      res.status(404);
      throw new Error('Quiz not found');
    }

    if (
      quiz.createdBy?.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      res.status(403);
      throw new Error('Not authorized to host a live session for this quiz');
    }

    if (!quiz.questions || quiz.questions.length === 0) {
      res.status(400);
      throw new Error('Quiz must have at least one question');
    }

    if (!['unlimited', 'one', 'two'].includes(attemptPolicy)) {
      res.status(400);
      throw new Error('Invalid attempt policy');
    }

    const clampedTimeLimit = Math.max(5, Math.min(300, Number(questionTimeLimit) || 30));
    const pin = await generateUniquePin();

    const session = await LiveSession.create({
      quiz: quiz._id,
      host: req.user._id,
      pin,
      attemptPolicy,
      status: 'waiting',
      currentQuestionIndex: -1,
      questionTimeLimit: clampedTimeLimit,
      participants: []
    });

    res.status(201).json({
      success: true,
      message: 'Live session created successfully',
      data: {
        _id: session._id,
        pin: session.pin,
        attemptPolicy: session.attemptPolicy,
        status: session.status,
        questionTimeLimit: session.questionTimeLimit,
        joinPath: `/live/join/${session.pin}`,
        quiz: {
          _id: quiz._id,
          title: quiz.title,
          subject: quiz.subject,
          category: quiz.category,
          questionCount: quiz.questions.length
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get host's live sessions
// @route   GET /api/live/host
// @access  Private (host, admin)
export const getHostLiveSessions = async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { host: req.user._id };
    const sessions = await LiveSession.find(filter)
      .populate('quiz', 'title subject category difficulty questions')
      .sort({ createdAt: -1 })
      .lean();

    const formatted = sessions.map((s) => ({
      _id: s._id,
      pin: s.pin,
      attemptPolicy: s.attemptPolicy,
      status: s.status,
      currentQuestionIndex: s.currentQuestionIndex,
      questionTimeLimit: s.questionTimeLimit,
      participantCount: Array.isArray(s.participants) ? s.participants.length : 0,
      createdAt: s.createdAt,
      quiz: s.quiz
        ? {
            _id: s.quiz._id,
            title: s.quiz.title,
            subject: s.quiz.subject,
            category: s.quiz.category,
            difficulty: s.quiz.difficulty,
            questionCount: Array.isArray(s.quiz.questions) ? s.quiz.questions.length : 0
          }
        : null
    }));

    res.json({
      success: true,
      data: formatted
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Validate PIN & fetch public live session metadata
// @route   GET /api/live/:pin
// @access  Public / Optional Auth
export const getLiveSessionByPin = async (req, res, next) => {
  try {
    const pin = String(req.params.pin || '').trim();
    const session = await LiveSession.findOne({ pin })
      .populate('quiz', 'title description subject category difficulty totalMarks questions._id')
      .populate('host', 'name')
      .lean();

    if (!session) {
      res.status(404);
      throw new Error('Live session not found for this PIN');
    }

    res.json({
      success: true,
      data: {
        _id: session._id,
        pin: session.pin,
        attemptPolicy: session.attemptPolicy,
        status: session.status,
        currentQuestionIndex: session.currentQuestionIndex,
        questionTimeLimit: session.questionTimeLimit,
        participantCount: session.participants?.length || 0,
        hostName: session.host?.name || 'Host',
        quiz: session.quiz
          ? {
              _id: session.quiz._id,
              title: session.quiz.title,
              description: session.quiz.description,
              subject: session.quiz.subject,
              category: session.quiz.category,
              difficulty: session.quiz.difficulty,
              totalMarks: session.quiz.totalMarks,
              questionCount: session.quiz.questions?.length || 0
            }
          : null
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get live session final results & leaderboard
// @route   GET /api/live/:pin/results
// @access  Public / Optional Auth
export const getLiveSessionResults = async (req, res, next) => {
  try {
    const pin = String(req.params.pin || '').trim();
    const session = await LiveSession.findOne({ pin })
      .populate('quiz', 'title subject category difficulty totalMarks')
      .lean();

    if (!session) {
      res.status(404);
      throw new Error('Live session not found');
    }

    const attempts = await LiveAttempt.find({ liveSession: session._id })
      .populate('user', 'name email')
      .sort({ rank: 1, score: -1 })
      .lean();

    res.json({
      success: true,
      data: {
        session: {
          _id: session._id,
          pin: session.pin,
          status: session.status,
          attemptPolicy: session.attemptPolicy,
          questionTimeLimit: session.questionTimeLimit
        },
        quiz: session.quiz,
        results: attempts
      }
    });
  } catch (error) {
    next(error);
  }
};
