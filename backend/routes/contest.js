import express from 'express';
import * as contestController from '../controllers/ContestController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

router.post('/', requireAuth, requireAdmin, contestController.createContest);
router.get('/', requireAuth, contestController.getContests);
router.get('/:id', requireAuth, contestController.getContestById);
router.put('/:id', requireAuth, requireAdmin, contestController.updateContest);
router.delete('/:id', requireAuth, requireAdmin, contestController.deleteContest);
router.post('/register', requireAuth, contestController.registerUserForContest);
router.post('/unregister', requireAuth, contestController.unregisterUserFromContest);
router.post('/addProblem', requireAuth, requireAdmin, contestController.addProblemToContest);
router.post('/removeProblem', requireAuth, requireAdmin, contestController.removeProblemFromContest);
router.post('/validate-password', requireAuth, contestController.validateContestPassword);

export default router;
