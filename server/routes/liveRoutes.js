import express from 'express';
import {
  createLiveSession,
  getHostLiveSessions,
  getLiveSessionByPin,
  getLiveSessionResults
} from '../controllers/liveController.js';
import { protect, authorizeRoles, optionalProtect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/host', protect, authorizeRoles('host', 'admin'), getHostLiveSessions);
router.post('/', protect, authorizeRoles('host', 'admin'), createLiveSession);
router.get('/:pin', optionalProtect, getLiveSessionByPin);
router.get('/:pin/results', optionalProtect, getLiveSessionResults);

export default router;
