import mongoose from 'mongoose';

const AnswerRecordSchema = new mongoose.Schema(
  {
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    selectedOptionIndex: {
      type: Number,
      default: null
    },
    isCorrect: {
      type: Boolean,
      required: true,
      default: false
    },
    marksAwarded: {
      type: Number,
      required: true,
      default: 0
    }
  },
  { _id: false }
);

const QuizAttemptSchema = new mongoose.Schema(
  {
    quiz: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    answers: {
      type: [AnswerRecordSchema],
      default: []
    },
    score: {
      type: Number,
      required: true,
      default: 0
    },
    totalMarks: {
      type: Number,
      required: true,
      default: 0
    },
    percentage: {
      type: Number,
      required: true,
      default: 0
    },
    correctCount: {
      type: Number,
      required: true,
      default: 0
    },
    totalQuestions: {
      type: Number,
      required: true,
      default: 0
    },
    completedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

QuizAttemptSchema.index({ student: 1, completedAt: -1 });
QuizAttemptSchema.index({ quiz: 1, student: 1 });
QuizAttemptSchema.index({ completedAt: -1 });

export default mongoose.model('QuizAttempt', QuizAttemptSchema);
