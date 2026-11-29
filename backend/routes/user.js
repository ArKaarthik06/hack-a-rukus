import express from 'express';
import * as UserController from '../controllers/UserController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

router.post('/', requireAuth, requireAdmin, UserController.createUser);
router.get('/', requireAuth, requireAdmin, UserController.getUsers);
router.get('/:id', requireAuth, UserController.getUserById);
router.put('/:id', requireAuth, UserController.updateUser);
router.delete('/:id', requireAuth, requireAdmin, UserController.deleteUser);
router.patch('/:id', requireAuth, UserController.partialUpdateUser);

export default router;
