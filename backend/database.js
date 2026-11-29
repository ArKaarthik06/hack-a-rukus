import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from './models/user.js';

dotenv.config();

async function seedAdminIfConfigured() {
    const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.SEED_ADMIN_PASSWORD;
    if (!email || !password) return;

    const existing = await User.findOne({ email }).lean();
    if (!existing) {
        const passwordHash = await bcrypt.hash(password, 10);
        await User.create({
            id: `local|${crypto.randomUUID()}`,
            name: process.env.SEED_ADMIN_NAME || 'Admin',
            email,
            passwordHash,
            type: 'admin',
        });
        console.log(`Seeded admin account: ${email}`);
    }
}

const DBConnection = async () => {
    const MONGODB_URL = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/online_judge';
    try {
        await mongoose.connect(MONGODB_URL);
        console.log("connected successfully");
        await seedAdminIfConfigured();
    } catch (error) {
        console.error("MongoDB connection error:", error.message);
        throw error;
    }
};

export default DBConnection;