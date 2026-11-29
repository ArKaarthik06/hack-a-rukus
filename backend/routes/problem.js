import express from 'express';
import * as problemController from '../controllers/ProblemController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

router.post('/', requireAuth, requireAdmin, problemController.createProblem);
router.get('/', requireAuth, problemController.getProblems);
router.get('/:id', requireAuth, problemController.getProblemById);
router.put('/:id', requireAuth, requireAdmin, problemController.updateProblem);
router.delete('/:id', requireAuth, requireAdmin, problemController.deleteProblem);

export default router;
