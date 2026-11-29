import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from '../models/user.js';

function canAccessUser(req, targetUserId) {
  return req.user?.type === 'admin' || req.user?.id === targetUserId;
}

function sanitizeUser(userDoc) {
  const obj = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
  delete obj.passwordHash;
  return obj;
}

// CREATE (admin only)
export const createUser = async (req, res) => {
  try {
    const { password, id, ...rest } = req.body;
    const userData = {
      ...rest,
      id: (id && id.trim()) || `local|${crypto.randomUUID()}`,
    };
    if (password) {
      userData.passwordHash = await bcrypt.hash(password, 10);
    }
    const user = new User(userData);
    await user.save();
    res.status(201).json(sanitizeUser(user));
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// READ ALL USERS (admin only)
export const getUsers = async (req, res) => {
  try {
    const users = await User.find().lean();
    res.json(users.map(sanitizeUser));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// READ ONE USER BY CUSTOM ID
export const getUserById = async (req, res) => {
  if (!canAccessUser(req, req.params.id)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  try {
    const user = await User.findOne({ id: req.params.id }).lean();
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(sanitizeUser(user));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

async function applyUserUpdate(req, res) {
  if (!canAccessUser(req, req.params.id)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  try {
    const { password, passwordHash, type, id, ...rest } = req.body;
    const updateFields = { ...rest };

    // Only admins can change user role/type
    if (req.user?.type === 'admin' && type) {
      updateFields.type = type;
    }
    if (password) {
      updateFields.passwordHash = await bcrypt.hash(password, 10);
    }

    const updated = await User.findOneAndUpdate(
      { id: req.params.id },
      { $set: updateFields },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(sanitizeUser(updated));
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

// UPDATE USER BY CUSTOM ID
export const updateUser = applyUserUpdate;

// DELETE USER BY CUSTOM ID (admin only)
export const deleteUser = async (req, res) => {
  try {
    const deleted = await User.findOneAndDelete({ id: req.params.id });
    if (!deleted) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const logoutUser = (req, res) => {
  res.json({ message: 'Logged out successfully' });
};

// PARTIAL UPDATE USER BY CUSTOM ID (PATCH)
export const partialUpdateUser = applyUserUpdate;
