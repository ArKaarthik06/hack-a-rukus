import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  id:       { type: String, required: true, unique: true },
  name:     { type: String, required: true, trim: true },
  email:    { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, select: false },
  type: { type: String, enum: ['user', 'admin'], default: 'user', required: true },
  contest: {type: mongoose.Schema.Types.ObjectId, ref: 'Contest', default: null },
  currentSessionId: { type: String, default: null }, // Stores the active UUID
  lastActiveAt:     { type: Date, default: null }    // Stores time of last heartbeat
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

export default User;
