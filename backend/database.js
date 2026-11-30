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
    const sampleProblems = [
        {
            id: 'sum-of-two-numbers',
            title: 'Sum of Two Numbers',
            description:
                'Given two integers a and b, return their sum (a + b).\n\nImplement the function in Solution without reading from stdin or printing output.\n\nExample 1:\nInput: 2 3\nOutput: 5\n\nExample 2:\nInput: -4 10\nOutput: 6',
            score: 100,
            codeBase: 'class Solution:\n    def sumTwo(self, a: int, b: int) -> int:\n        # Write your code here\n        pass\n',
            boilerplates: {
                py: 'class Solution:\n    def sumTwo(self, a: int, b: int) -> int:\n        # Write your code here\n        pass\n',
                cpp: 'class Solution {\npublic:\n    long long sumTwo(long long a, long long b) {\n        // Write your code here\n        return 0;\n    }\n};\n',
                java: 'class Solution {\n    public long sumTwo(long a, long b) {\n        // Write your code here\n        return 0;\n    }\n}\n',
            },
            drivers: {
                py: 'import sys\nfrom typing import *\n\n{{USER_CODE}}\n\nif __name__ == "__main__":\n    data = sys.stdin.read().strip().split()\n    a, b = int(data[0]), int(data[1])\n    print(Solution().sumTwo(a, b))\n',
                cpp: '#include <bits/stdc++.h>\nusing namespace std;\n\n{{USER_CODE}}\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    long long a, b;\n    if (cin >> a >> b) {\n        Solution sol;\n        cout << sol.sumTwo(a, b);\n    }\n    return 0;\n}\n',
                java: 'import java.util.*;\n\n{{USER_CODE}}\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (sc.hasNextLong()) {\n            long a = sc.nextLong();\n            long b = sc.nextLong();\n            Solution sol = new Solution();\n            System.out.print(sol.sumTwo(a, b));\n        }\n    }\n}\n',
            },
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
                'Given a lowercase string s, return true if s is a palindrome (reads the same forwards and backwards), otherwise return false.\n\nImplement the function in Solution without reading from stdin or printing output.\n\nExample 1:\nInput: racecar\nOutput: true\n\nExample 2:\nInput: hello\nOutput: false',
            score: 100,
            codeBase: 'class Solution:\n    def isPalindrome(self, s: str) -> bool:\n        # Write your code here\n        pass\n',
            boilerplates: {
                py: 'class Solution:\n    def isPalindrome(self, s: str) -> bool:\n        # Write your code here\n        pass\n',
                cpp: 'class Solution {\npublic:\n    bool isPalindrome(string s) {\n        // Write your code here\n        return false;\n    }\n};\n',
                java: 'class Solution {\n    public boolean isPalindrome(String s) {\n        // Write your code here\n        return false;\n    }\n}\n',
            },
            drivers: {
                py: 'import sys\nfrom typing import *\n\n{{USER_CODE}}\n\nif __name__ == "__main__":\n    s = sys.stdin.read().strip()\n    res = Solution().isPalindrome(s)\n    print("true" if res else "false")\n',
                cpp: '#include <bits/stdc++.h>\nusing namespace std;\n\n{{USER_CODE}}\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    string s;\n    if (cin >> s) {\n        Solution sol;\n        cout << (sol.isPalindrome(s) ? "true" : "false");\n    }\n    return 0;\n}\n',
                java: 'import java.util.*;\n\n{{USER_CODE}}\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.hasNext() ? sc.next() : "";\n        Solution sol = new Solution();\n        System.out.print(sol.isPalindrome(s) ? "true" : "false");\n    }\n}\n',
            },
            testcases: [
                { input: 'racecar', output: 'true' },
                { input: 'hello', output: 'false' },
                { input: 'madam', output: 'true' },
            ],
            constraintLimit: 0,
        },
    ];

    for (const prob of sampleProblems) {
        const existing = await Problem.findOne({ id: prob.id }).lean();
        if (!existing) {
            await Problem.create(prob);
        } else if (!existing.drivers?.py) {
            // Upgrade legacy stdin/stdout sample problems to LeetCode-style once
            await Problem.updateOne(
                { id: prob.id },
                {
                    $set: {
                        description: prob.description,
                        codeBase: prob.codeBase,
                        boilerplates: prob.boilerplates,
                        drivers: prob.drivers,
                        testcases: prob.testcases,
                    },
                }
            );
            console.log(`Upgraded sample problem to LeetCode style: ${prob.id}`);
        }
    }

    const contestCount = await Contest.countDocuments();
    if (contestCount > 0) return;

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