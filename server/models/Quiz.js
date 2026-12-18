import mongoose from 'mongoose';

const QuestionSchema = new mongoose.Schema(
  {
    questionText: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true
    },
    options: {
      type: [String],
      required: [true, 'Four options are required'],
      validate: {
        validator: function (arr) {
          return (
            Array.isArray(arr) &&
            arr.length === 4 &&
            arr.every((opt) => typeof opt === 'string' && opt.trim().length > 0)
          );
        },
        message: 'Each question must have exactly 4 non-empty options'
      }
    },
    correctOptionIndex: {
      type: Number,
      required: [true, 'Correct option index is required'],
      min: [0, 'Correct option index must be between 0 and 3'],
      max: [3, 'Correct option index must be between 0 and 3']
    },
    marks: {
      type: Number,
      required: true,
      default: 1,
      min: [1, 'Marks must be at least 1']
    },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Medium'
    }
  },
  { _id: true }
);

const QuizSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Quiz title is required'],
      trim: true
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true
    },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Medium'
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    questions: {
      type: [QuestionSchema],
      validate: {
        validator: function (arr) {
          return Array.isArray(arr) && arr.length > 0;
        },
        message: 'A quiz must contain at least one question'
      }
    },
    totalMarks: {
      type: Number,
      default: 0
    },
    isPublished: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

QuizSchema.index({ createdBy: 1, createdAt: -1 });
QuizSchema.index({ subject: 1, category: 1, difficulty: 1 });
QuizSchema.index({ isPublished: 1, createdAt: -1 });

QuizSchema.pre('save', function (next) {
  if (Array.isArray(this.questions)) {
    this.totalMarks = this.questions.reduce((sum, q) => sum + (Number(q.marks) || 1), 0);
  } else {
    this.totalMarks = 0;
  }
  next();
});

export default mongoose.model('Quiz', QuizSchema);
