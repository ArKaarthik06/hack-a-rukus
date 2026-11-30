import Problem from '../models/problem.js';

// CREATE Problem
export const createProblem = async (req, res) => {
  try {
    const problem = new Problem(req.body);
    await problem.save();
    res.status(201).json(problem);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

function sanitizeProblemForRole(problemDoc, isAdmin) {
  const obj = problemDoc.toObject ? problemDoc.toObject() : { ...problemDoc };
  if (!isAdmin) {
    delete obj.drivers;
    if (Array.isArray(obj.testcases)) {
      obj.testcases = obj.testcases.slice(0, 2);
    }
  }
  return obj;
}

// READ ALL Problems
export const getProblems = async (req, res) => {
  try {
    const isAdmin = req.user?.type === 'admin';
    const problems = await Problem.find().lean();
    res.json(problems.map((p) => sanitizeProblemForRole(p, isAdmin)));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// READ ONE by Custom `id` Field
export const getProblemById = async (req, res) => {
  try {
    const isAdmin = req.user?.type === 'admin';
    const problem = await Problem.findOne({ id: req.params.id }).lean();
    if (!problem) return res.status(404).json({ error: "Problem not found" });
    res.json(sanitizeProblemForRole(problem, isAdmin));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// UPDATE Problem by Custom `id`
export const updateProblem = async (req, res) => {
  try {
    const updated = await Problem.findOneAndUpdate(
      { id: req.params.id },   
      req.body,
      { new: true }
    );

    if (!updated) return res.status(404).json({ error: "Problem not found" });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// DELETE Problem by Custom `id`
export const deleteProblem = async (req, res) => {
  try {
    const deleted = await Problem.findOneAndDelete({ id: req.params.id });
    if (!deleted) return res.status(404).json({ error: "Problem not found" });
    res.json({ message: "Problem deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
