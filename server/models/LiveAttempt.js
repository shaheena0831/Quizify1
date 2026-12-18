import mongoose from 'mongoose';

const LiveAnswerSchema = new mongoose.Schema(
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
      default: false
    },
    pointsAwarded: {
      type: Number,
      default: 0
    },
    responseTimeMs: {
      type: Number,
      default: 0
    }
  },
  { _id: false }
);

const LiveAttemptSchema = new mongoose.Schema(
  {
    liveSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LiveSession',
      required: true
    },
    quiz: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    participantName: {
      type: String,
      required: true,
      trim: true
    },
    clientToken: {
      type: String,
      default: null
    },
    score: {
      type: Number,
      default: 0
    },
    correctCount: {
      type: Number,
      default: 0
    },
    totalQuestions: {
      type: Number,
      required: true,
      default: 0
    },
    rank: {
      type: Number,
      default: 0
    },
    answers: {
      type: [LiveAnswerSchema],
      default: []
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

LiveAttemptSchema.index({ liveSession: 1, score: -1 });
LiveAttemptSchema.index({ quiz: 1, completedAt: -1 });
LiveAttemptSchema.index({ user: 1, completedAt: -1 });

export default mongoose.model('LiveAttempt', LiveAttemptSchema);
