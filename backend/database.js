import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from './models/user.js';

dotenv.config();

async function seedUserIfConfigured({ email, password, name, type }) {
    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !password) return;

    const existing = await User.findOne({ email: cleanEmail }).lean();
    if (!existing) {
        const passwordHash = await bcrypt.hash(password, 10);
        await User.create({
            id: `local|${crypto.randomUUID()}`,
            name: name || (type === 'admin' ? 'Admin' : 'Participant'),
            email: cleanEmail,
            passwordHash,
            type,
        });
        console.log(`Seeded ${type} account: ${cleanEmail}`);
    }
}

async function seedDefaultAccounts() {
    await seedUserIfConfigured({
        email: process.env.SEED_ADMIN_EMAIL,
        password: process.env.SEED_ADMIN_PASSWORD,
        name: process.env.SEED_ADMIN_NAME || 'Admin',
        type: 'admin',
    });
    await seedUserIfConfigured({
        email: process.env.SEED_USER_EMAIL,
        password: process.env.SEED_USER_PASSWORD,
        name: process.env.SEED_USER_NAME || 'Participant',
        type: 'user',
    });
}

const DBConnection = async () => {
    const MONGODB_URL = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/online_judge';
    try {
        await mongoose.connect(MONGODB_URL);
        console.log("connected successfully");
        await seedDefaultAccounts();
    } catch (error) {
        console.error("MongoDB connection error:", error.message);
        throw error;
    }
};

export default DBConnection;