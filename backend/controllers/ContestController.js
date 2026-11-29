import Contest from '../models/contest.js';

function sanitizeContest(contestDoc) {
  const obj = contestDoc.toObject ? contestDoc.toObject() : { ...contestDoc };
  const hasPassword = Boolean(obj.password);
  delete obj.password;
  return { ...obj, hasPassword };
}

// CREATE Contest
export const createContest = async (req, res) => {
  try {
    const contest = new Contest(req.body);
    await contest.save();
    res.status(201).json(sanitizeContest(contest));
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// READ ALL Contests
export const getContests = async (req, res) => {
  try {
    const contests = await Contest.find().lean();
    res.json(contests.map(sanitizeContest));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// READ ONE Contest by ID
export const getContestById = async (req, res) => {
  try {
    const contest = await Contest.findById(req.params.id).lean();
    if (!contest) return res.status(404).json({ error: "Contest not found" });
    res.json(sanitizeContest(contest));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// UPDATE Contest by ID
export const updateContest = async (req, res) => {
  try {
    const contest = await Contest.findById(req.params.id);
    if (!contest) return res.status(404).json({ error: "Contest not found" });

    const { password, ...rest } = req.body;
    Object.assign(contest, rest);
    if (typeof password === 'string' && password.trim() !== '') {
      contest.password = password;
    }

    await contest.save();
    res.json(sanitizeContest(contest));
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// DELETE Contest by ID
export const deleteContest = async (req, res) => {
  try {
    const deleted = await Contest.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Contest not found" });
    res.json({ message: "Contest deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// REGISTER User for Contest (atomic)
export const registerUserForContest = async (req, res) => {
  const contestId = req.body.contestId;
  const userId = req.user?.type === 'admin' && req.body.userId ? req.body.userId : req.user?.id;
  if (!contestId || !userId) {
    return res.status(400).json({ error: "contestId and userId are required" });
  }

  try {
    const existing = await Contest.findById(contestId).select('participants').lean();
    if (!existing) return res.status(404).json({ error: "Contest not found" });
    if ((existing.participants || []).includes(userId)) {
      return res.status(400).json({ error: "User already registered" });
    }

    await Contest.updateOne(
      { _id: contestId },
      { $addToSet: { participants: userId } }
    );

    res.json({ message: "User registered to contest successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// UNREGISTER User from Contest (atomic)
export const unregisterUserFromContest = async (req, res) => {
  const contestId = req.body.contestId;
  const userId = req.user?.type === 'admin' && req.body.userId ? req.body.userId : req.user?.id;

  if (!contestId || !userId) {
    return res.status(400).json({ error: "contestId and userId are required" });
  }

  try {
    const updated = await Contest.findByIdAndUpdate(
      contestId,
      { $pull: { participants: userId } },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: "Contest not found" });

    res.json({ message: "User unregistered from contest successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Add a problem to a contest's problems array
export const addProblemToContest = async (req, res) => {
  const { contestId, problemId } = req.body;
  if (!contestId || !problemId) {
    return res.status(400).json({ message: "contestId and problemId are required" });
  }

  try {
    const contest = await Contest.findById(contestId);
    if (!contest) return res.status(404).json({ message: 'Contest not found' });

    if ((contest.problems || []).includes(problemId)) {
      return res.status(400).json({ message: 'Problem already added to contest' });
    }

    const updated = await Contest.findByIdAndUpdate(
      contestId,
      { $addToSet: { problems: problemId } },
      { new: true }
    );

    res.status(200).json({ message: 'Problem added to contest', contest: sanitizeContest(updated) });
  } catch (error) {
    console.error('Error adding problem to contest:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Remove a problem from a contest's problems array
export const removeProblemFromContest = async (req, res) => {
  const { contestId, problemId } = req.body;

  if (!contestId || !problemId) {
    return res.status(400).json({ message: "contestId and problemId are required" });
  }

  try {
    const contest = await Contest.findById(contestId);
    if (!contest) return res.status(404).json({ message: 'Contest not found' });

    if (!contest.problems || contest.problems.length === 0) {
      return res.status(400).json({ message: 'No problems associated with this contest' });
    }

    if (!contest.problems.includes(problemId)) {
      return res.status(400).json({ message: 'Problem not found in contest' });
    }

    const updated = await Contest.findByIdAndUpdate(
      contestId,
      { $pull: { problems: problemId } },
      { new: true }
    );

    res.status(200).json({ message: 'Problem removed from contest', contest: sanitizeContest(updated) });
  } catch (error) {
    console.error('Error removing problem from contest:', error);
    res.status(500).json({ message: 'Server error' });
  }
};



// Validate contest password
export const validateContestPassword = async (req, res) => {
  const { contestId, password } = req.body;
  
  if (!contestId || !password) {
    return res.status(400).json({ error: "contestId and password are required" });
  }

  try {
    const contest = await Contest.findById(contestId);
    if (!contest) {
      return res.status(404).json({ error: "Contest not found" });
    }

    if (!contest.password) {
      // No password set, so consider validated
      return res.json({ valid: true });
    }

    const isValid = await contest.comparePassword(password);
    return res.json({ valid: isValid });
  } catch (error) {
    console.error("Error validating contest password:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};