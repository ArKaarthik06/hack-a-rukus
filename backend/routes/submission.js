import express from 'express';
import * as submissionController from '../controllers/SubmissionController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

router.post('/', requireAuth, requireAdmin, submissionController.createSubmission);
router.get('/', requireAuth, submissionController.getSubmissions);
router.get('/:id', requireAuth, submissionController.getSubmissionById);
router.put('/:id', requireAuth, requireAdmin, submissionController.updateSubmission);
router.delete('/:id', requireAuth, requireAdmin, submissionController.deleteSubmission);

export default router;
