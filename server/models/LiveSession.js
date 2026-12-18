import mongoose from 'mongoose';

const ParticipantSchema = new mongoose.Schema(
  {
    socketId: {
      type: String,
      default: ''
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    clientToken: {
      type: String,
      default: null
    },
    guestName: {
      type: String,
      required: true,
      trim: true
    },
    score: {
      type: Number,
      default: 0
    },
    streak: {
      type: Number,
      default: 0
    },
    attemptsUsed: {
      type: Number,
      default: 0
    },
    isConnected: {
      type: Boolean,
      default: true
    },
    answeredCurrent: {
      type: Boolean,
      default: false
    }
  },
  { _id: true }
);

const LiveSessionSchema = new mongoose.Schema(
  {
    quiz: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    pin: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    attemptPolicy: {
      type: String,
      enum: ['unlimited', 'one', 'two'],
      default: 'unlimited'
    },
    status: {
      type: String,
      enum: ['waiting', 'active', 'finished'],
      default: 'waiting'
    },
    currentQuestionIndex: {
      type: Number,
      default: -1
    },
    questionTimeLimit: {
      type: Number,
      default: 30,
      min: 5,
      max: 300
    },
    participants: {
      type: [ParticipantSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

LiveSessionSchema.index({ host: 1, createdAt: -1 });
LiveSessionSchema.index({ status: 1 });

export default mongoose.model('LiveSession', LiveSessionSchema);
