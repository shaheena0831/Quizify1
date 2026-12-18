import express from 'express';
import {
  getQuizzes,
  getQuizById,
  createQuiz,
  updateQuiz,
  deleteQuiz,
  getHostAnalytics,
  getQuizAttempts
} from '../controllers/quizController.js';
import { submitQuizAttempt } from '../controllers/attemptController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/analytics', protect, authorizeRoles('host', 'admin'), getHostAnalytics);
router.get('/', protect, getQuizzes);
router.post('/', protect, authorizeRoles('host', 'admin'), createQuiz);

router.get('/:id', protect, getQuizById);
router.put('/:id', protect, authorizeRoles('host', 'admin'), updateQuiz);
router.delete('/:id', protect, authorizeRoles('host', 'admin'), deleteQuiz);

router.post('/:id/attempt', protect, submitQuizAttempt);
router.get('/:id/attempts', protect, authorizeRoles('host', 'admin'), getQuizAttempts);

export default router;
