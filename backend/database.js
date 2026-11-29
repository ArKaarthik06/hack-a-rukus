import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from './models/user.js';
import Problem from './models/problem.js';
import Contest from './models/contest.js';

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

async function seedDefaultContestIfEmpty() {
    const contestCount = await Contest.countDocuments();
    if (contestCount > 0) return;

    const sampleProblems = [
        {
            id: 'sum-of-two-numbers',
            title: 'Sum of Two Numbers',
            description:
                'Given two space-separated integers a and b on a single line, print their sum (a + b).\n\nInput:\nTwo integers a and b.\n\nOutput:\nA single integer representing a + b.',
            score: 100,
            codeBase: 'a, b = map(int, input().split())\n# Print the sum of a and b\n',
            testcases: [
                { input: '2 3', output: '5' },
                { input: '-4 10', output: '6' },
                { input: '100000 250000', output: '350000' },
            ],
            constraintLimit: 0,
        },
        {
            id: 'palindrome-check',
            title: 'Palindrome Check',
            description:
                'Given a single lowercase string s, print YES if s is a palindrome (reads the same forwards and backwards), otherwise print NO.\n\nInput:\nA single string s.\n\nOutput:\nYES or NO.',
            score: 100,
            codeBase: 's = input().strip()\n# Print YES if s is a palindrome, else NO\n',
            testcases: [
                { input: 'racecar', output: 'YES' },
                { input: 'hello', output: 'NO' },
                { input: 'madam', output: 'YES' },
            ],
            constraintLimit: 0,
        },
    ];

    for (const prob of sampleProblems) {
        await Problem.findOneAndUpdate(
            { id: prob.id },
            { $setOnInsert: prob },
            { upsert: true }
        );
    }

    const now = Date.now();
    await Contest.create({
        name: 'Sample Practice Contest',
        start: new Date(now - 10 * 60 * 1000),
        end: new Date(now + 7 * 24 * 60 * 60 * 1000),
        problems: sampleProblems.map((p) => p.id),
        participants: [],
        duration: 120,
    });
    console.log('Seeded default contest with 2 example problems');
}

const DBConnection = async () => {
    const MONGODB_URL = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/online_judge';
    try {
        await mongoose.connect(MONGODB_URL);
        console.log("connected successfully");
        await seedDefaultAccounts();
        await seedDefaultContestIfEmpty();
    } catch (error) {
        console.error("MongoDB connection error:", error.message);
        throw error;
    }
};

export default DBConnection;