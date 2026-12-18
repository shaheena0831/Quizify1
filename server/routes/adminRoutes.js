import express from 'express';
import {
  getAdminStats,
  getHosts,
  createHost,
  toggleHostStatus,
  deleteHost,
  getGlobalAttempts
} from '../controllers/adminController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, authorizeRoles('admin'));

router.get('/stats', getAdminStats);
router.get('/hosts', getHosts);
router.post('/hosts', createHost);
router.patch('/hosts/:id/toggle', toggleHostStatus);
router.delete('/hosts/:id', deleteHost);
router.get('/attempts', getGlobalAttempts);

export default router;
