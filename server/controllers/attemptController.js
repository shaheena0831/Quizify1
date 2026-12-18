import Quiz from '../models/Quiz.js';
import QuizAttempt from '../models/QuizAttempt.js';
import LiveAttempt from '../models/LiveAttempt.js';

// @desc    Submit a self-paced quiz attempt (server-side evaluation)
// @route   POST /api/quizzes/:id/attempt
// @access  Private
export const submitQuizAttempt = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);

    if (!quiz) {
      res.status(404);
      throw new Error('Quiz not found');
    }

    if (
      !quiz.isPublished &&
      req.user.role !== 'admin' &&
      quiz.createdBy?.toString() !== req.user._id.toString()
    ) {
      res.status(403);
      throw new Error('This quiz is not available for attempts');
    }

    const submittedAnswers = Array.isArray(req.body.answers) ? req.body.answers : [];
    const answerMap = new Map();
    for (const ans of submittedAnswers) {
      if (ans && ans.questionId) {
        answerMap.set(String(ans.questionId), ans.selectedOptionIndex);
      }
    }

    let score = 0;
    let correctCount = 0;
    const gradedAnswers = [];

    for (const q of quiz.questions) {
      const rawSelection = answerMap.get(String(q._id));
      const selectedOptionIndex =
        rawSelection !== null &&
        rawSelection !== undefined &&
        rawSelection !== '' &&
        Number.isInteger(Number(rawSelection)) &&
        Number(rawSelection) >= 0 &&
        Number(rawSelection) <= 3
          ? Number(rawSelection)
          : null;

      const isCorrect =
        selectedOptionIndex !== null && selectedOptionIndex === q.correctOptionIndex;
      const marksAwarded = isCorrect ? Number(q.marks) || 1 : 0;

      if (isCorrect) correctCount += 1;
      score += marksAwarded;

      gradedAnswers.push({
        questionId: q._id,
        selectedOptionIndex,
        isCorrect,
        marksAwarded
      });
    }

    const totalMarks =
      quiz.totalMarks ||
      quiz.questions.reduce((sum, q) => sum + (Number(q.marks) || 1), 0);
    const totalQuestions = quiz.questions.length;
    const percentage =
      totalMarks > 0 ? Math.round((score / totalMarks) * 1000) / 10 : 0;

    const attempt = await QuizAttempt.create({
      quiz: quiz._id,
      student: req.user._id,
      answers: gradedAnswers,
      score,
      totalMarks,
      percentage,
      correctCount,
      totalQuestions,
      completedAt: new Date()
    });

    res.status(201).json({
      success: true,
      message: 'Quiz submitted and graded successfully',
      data: attempt
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current user's quiz attempt history and accuracy stats
// @route   GET /api/attempts/my
// @access  Private
export const getMyAttempts = async (req, res, next) => {
  try {
    const [attempts, liveAttempts] = await Promise.all([
      QuizAttempt.find({ student: req.user._id })
        .populate('quiz', 'title subject category difficulty totalMarks')
        .sort({ completedAt: -1 })
        .lean(),
      LiveAttempt.find({ user: req.user._id })
        .populate('quiz', 'title subject category difficulty')
        .populate('liveSession', 'pin')
        .sort({ completedAt: -1 })
        .lean()
    ]);

    const totalAttempts = attempts.length;
    const avgPercentage =
      totalAttempts > 0
        ? Math.round(
            (attempts.reduce((sum, a) => sum + (a.percentage || 0), 0) /
              totalAttempts) *
              10
          ) / 10
        : 0;
    const bestPercentage =
      totalAttempts > 0
        ? Math.max(...attempts.map((a) => a.percentage || 0))
        : 0;
    const totalCorrect = attempts.reduce((sum, a) => sum + (a.correctCount || 0), 0);
    const totalQuestionsAnswered = attempts.reduce(
      (sum, a) => sum + (a.totalQuestions || 0),
      0
    );

    res.json({
      success: true,
      data: {
        summary: {
          totalAttempts,
          avgPercentage,
          bestPercentage,
          totalCorrect,
          totalQuestionsAnswered,
          accuracyRate:
            totalQuestionsAnswered > 0
              ? Math.round((totalCorrect / totalQuestionsAnswered) * 1000) / 10
              : 0,
          liveGamesPlayed: liveAttempts.length
        },
        attempts,
        liveAttempts
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get detailed attempt result with answer review
// @route   GET /api/attempts/:id
// @access  Private
export const getAttemptById = async (req, res, next) => {
  try {
    const attempt = await QuizAttempt.findById(req.params.id)
      .populate('student', 'name email')
      .populate('quiz')
      .lean();

    if (!attempt) {
      res.status(404);
      throw new Error('Attempt not found');
    }

    const isStudentOwner =
      attempt.student?._id?.toString() === req.user._id.toString();
    const isQuizHost =
      attempt.quiz?.createdBy?.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isStudentOwner && !isQuizHost && !isAdmin) {
      res.status(403);
      throw new Error('Not authorized to view this attempt');
    }

    const answerMap = new Map(
      (attempt.answers || []).map((a) => [String(a.questionId), a])
    );

    const review = (attempt.quiz?.questions || []).map((q) => {
      const ans = answerMap.get(String(q._id));
      return {
        questionId: q._id,
        questionText: q.questionText,
        options: q.options,
        correctOptionIndex: q.correctOptionIndex,
        marks: q.marks,
        difficulty: q.difficulty,
        selectedOptionIndex: ans ? ans.selectedOptionIndex : null,
        isCorrect: ans ? ans.isCorrect : false,
        marksAwarded: ans ? ans.marksAwarded : 0
      };
    });

    res.json({
      success: true,
      data: {
        _id: attempt._id,
        student: attempt.student,
        quiz: attempt.quiz
          ? {
              _id: attempt.quiz._id,
              title: attempt.quiz.title,
              subject: attempt.quiz.subject,
              category: attempt.quiz.category,
              difficulty: attempt.quiz.difficulty,
              totalMarks: attempt.quiz.totalMarks
            }
          : null,
        score: attempt.score,
        totalMarks: attempt.totalMarks,
        percentage: attempt.percentage,
        correctCount: attempt.correctCount,
        totalQuestions: attempt.totalQuestions,
        completedAt: attempt.completedAt,
        review
      }
    });
  } catch (error) {
    next(error);
  }
};
