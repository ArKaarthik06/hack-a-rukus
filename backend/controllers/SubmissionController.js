import Submission from '../models/submission.js';

// CREATE submission
export const createSubmission = async (req, res) => {
  try {
    const submission = new Submission(req.body);
    await submission.save();
    res.status(201).json(submission);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// READ ALL submissions, with optional filtering by user, problem, or contestId
export const getSubmissions = async (req, res) => {
  try {
    const filter = {};
    if (req.query.user) filter.user = req.query.user;
    if (req.query.problem) filter.problem = req.query.problem;
    if (req.query.contestId) filter.contestId = req.query.contestId;

    const submissions = await Submission.find(filter)
      .sort({ submittedAt: -1 })
      .lean();

    res.json(submissions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// READ ONE submission by ID
export const getSubmissionById = async (req, res) => {
  try {
    const submission = await Submission.findById(req.params.id).lean();
    if (!submission) return res.status(404).json({ error: "Submission not found" });
    res.json(submission);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// UPDATE submission by ID (usually for status updates)
export const updateSubmission = async (req, res) => {
  try {
    const updated = await Submission.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
    if (!updated) return res.status(404).json({ error: "Submission not found" });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// DELETE submission by ID
export const deleteSubmission = async (req, res) => {
  try {
    const deleted = await Submission.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Submission not found" });
    res.json({ message: "Deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
