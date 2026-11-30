import React, { useEffect, useState, useContext } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { setAiAssistanceEnabled, fetchAiAssistanceEnabled } from "../api/aiService";
import { AuthContext } from "../api/authuser";
import { useNavigate } from "react-router-dom";
import {
  addUser,
  readUsers,
  deleteUser,
  updateUser,
} from "../api/users";
import {
  addProblem,
  readProblems,
  deleteProblem,
  updateProblem,
} from "../api/problems";
import {
  addContest,
  readContests,
  deleteContest,
  updateContest,
  addProblemToContest,
} from "../api/contests";
import { v4 as uuidv4 } from "uuid";

const inputClass =
  "w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500";

const labelClass = "block text-xs font-medium text-zinc-400 mb-1.5";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  password?: string;
  type: string;
}

interface AdminTestcase {
  input: string;
  output: string;
}

interface LangCodeMap {
  py: string;
  cpp: string;
  java: string;
}

interface AdminProblem {
  id: string;
  title: string;
  description: string;
  score: number;
  codeBase: string;
  boilerplates?: LangCodeMap;
  drivers?: LangCodeMap;
  testcases: AdminTestcase[];
  constraintLimit: number;
  contestId?: string;
}

interface AdminContest {
  id?: string;
  _id?: string;
  name: string;
  start: Date | string | null;
  end: Date | string | null;
  password: string;
  duration: number;
  problems?: string[];
}

export default function AdminPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [problems, setProblems] = useState<AdminProblem[]>([]);
  const [contests, setContests] = useState<AdminContest[]>([]);
  const [error, setError] = useState("");
  const [view, setView] = useState<"users" | "problems" | "contests">("users");
  const [selectedContestId, setSelectedContestId] = useState("practice");
  const auth = useContext(AuthContext);
  const navigate = useNavigate();

  const [aiAssistanceEnabled, setAiAssistanceEnabledState] = useState(false);
  const [aiToggleLoading, setAiToggleLoading] = useState(false);

  // Users state
  const [newUser, setNewUser] = useState<AdminUser>({
    id: "",
    name: "",
    email: "",
    password: "",
    type: "user",
  });
  const [editUserId, setEditUserId] = useState<string | null>(null);

  // Problems state
  const emptyLangMap = (): LangCodeMap => ({ py: "", cpp: "", java: "" });
  const [problemLangTab, setProblemLangTab] = useState<"py" | "cpp" | "java">("py");
  const [newProblem, setNewProblem] = useState<AdminProblem>({
    id: "",
    title: "",
    description: "",
    score: 0,
    codeBase: "",
    boilerplates: emptyLangMap(),
    drivers: emptyLangMap(),
    testcases: [{ input: "", output: "" }],
    constraintLimit: 0,
  });
  const [editProblemId, setEditProblemId] = useState<string | null>(null);

  // Contests state
  const [newContest, setNewContest] = useState<AdminContest>({
    id: "",
    name: "",
    start: null,
    end: null,
    password: "",
    duration: 0,
  });
  const [editContestId, setEditContestId] = useState<string | null>(null);

  // Multi-selection for assigning problems to contests
  const [problemContestSelections, setProblemContestSelections] = useState<Record<string, Set<string>>>({});

  useEffect(() => {
    async function loadAiStatus() {
      try {
        const enabled = await fetchAiAssistanceEnabled();
        setAiAssistanceEnabledState(enabled);
      } catch (err) {
        console.error("Failed to load AI assistance status", err);
        setError("Failed to load AI assistance status");
      }
    }
    loadAiStatus();
  }, []);

  const toggleAiAssistance = async () => {
    const newValue = !aiAssistanceEnabled;
    setAiToggleLoading(true);
    try {
      await setAiAssistanceEnabled(newValue);
      setAiAssistanceEnabledState(newValue);
      setError("");
    } catch (err) {
      console.error("Failed to update AI assistance status", err);
      setError("Failed to update AI assistance status");
    } finally {
      setAiToggleLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [usersData, problemsData, contestsData] = await Promise.all([
        readUsers(),
        readProblems(),
        readContests(),
      ]);

      const contestsWithProblems = (contestsData || []).map((c: AdminContest) => ({
        ...c,
        problems: c.problems || [],
      }));

      setUsers(usersData || []);
      setProblems(problemsData || []);
      setContests(contestsWithProblems);
      setError("");
    } catch {
      setError("Failed to load data");
    }
  };

  // -------- User Handlers --------
  const handleUserSave = async () => {
    const { name, email, type } = newUser;
    if (!name.trim() || !email.trim() || !type.trim()) {
      setError("Fill name, email, and role.");
      return;
    }
    try {
      const payload: AdminUser = { ...newUser };
      if (!payload.password) delete payload.password;
      if (editUserId) {
        await updateUser(editUserId, payload);
      } else {
        await addUser(payload);
      }
      setNewUser({ id: "", name: "", email: "", password: "", type: "user" });
      setEditUserId(null);
      await fetchData();
      setError("");
    } catch {
      setError("Error saving user.");
    }
  };

  const handleEditUser = (user: AdminUser) => {
    setNewUser({ ...user, password: "" });
    setEditUserId(user.id);
  };

  const handleDeleteUser = async (id: string) => {
    try {
      await deleteUser(id);
      await fetchData();
    } catch {
      setError("Error deleting user");
    }
  };

  // -------- Problem Handlers --------
  const handleProblemSave = async () => {
    const { title, description, score } = newProblem;
    if (!title.trim() || !description.trim() || !score) {
      setError("Fill problem title, description, and score.");
      return;
    }

    try {
      if (editProblemId) {
        const problemToUpdate = { ...newProblem };
        delete problemToUpdate.contestId;
        await updateProblem(editProblemId, problemToUpdate);
      } else {
        const problemToAdd = { ...newProblem, id: uuidv4() };
        delete problemToAdd.contestId;
        await addProblem(problemToAdd);
      }
      setNewProblem({
        id: "",
        title: "",
        description: "",
        score: 0,
        codeBase: "",
        boilerplates: emptyLangMap(),
        drivers: emptyLangMap(),
        testcases: [{ input: "", output: "" }],
        constraintLimit: 0,
      });
      setEditProblemId(null);
      setError("");
      await fetchData();
    } catch (err) {
      setError("Error saving problem.");
      console.error(err);
    }
  };

  const handleEditProblem = (problem: AdminProblem) => {
    const rest = {
      ...problem,
      boilerplates: { ...emptyLangMap(), ...(problem.boilerplates || {}) },
      drivers: { ...emptyLangMap(), ...(problem.drivers || {}) },
    };
    delete rest.contestId;
    setNewProblem(rest);
    setEditProblemId(problem.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteProblem = async (id: string) => {
    try {
      await deleteProblem(id);
      const contestsToUpdate = contests.filter((c) => c.problems?.includes(id));
      for (const contest of contestsToUpdate) {
        const updatedProblems = contest.problems.filter((pid: string) => pid !== id);
        await updateContest(contest.id || contest._id, { ...contest, problems: updatedProblems });
      }
      await fetchData();
    } catch {
      setError("Error deleting problem");
    }
  };

  // -------- Contest Handlers --------
  const handleContestSave = async () => {
    const { name, start, end, password, duration } = newContest;
    if (!name.trim() || !start || !end) {
      setError("Fill contest name, start time, and end time.");
      return;
    }
    const startDate = start instanceof Date ? start : new Date(start);
    const endDate = end instanceof Date ? end : new Date(end);
    if (startDate >= endDate) {
      setError("Start date/time must be before end date/time.");
      return;
    }

    const contestToSave = {
      ...newContest,
      start: startDate.toISOString(),
      end: endDate.toISOString(),
      problems: newContest.problems || [],
      password,
      duration,
    };

    try {
      if (editContestId) {
        await updateContest(editContestId, contestToSave);
      } else {
        await addContest({ ...contestToSave, id: uuidv4() });
      }
      setNewContest({ id: "", name: "", start: null, end: null, password: "", duration: 0 });
      setEditContestId(null);
      await fetchData();
      setError("");
    } catch {
      setError("Error saving contest.");
    }
  };

  const handleEditContest = (contest: AdminContest) => {
    setNewContest({
      id: contest.id || contest._id || "",
      name: contest.name || "",
      start: contest.start ? new Date(contest.start) : null,
      end: contest.end ? new Date(contest.end) : null,
      problems: contest.problems || [],
      password: contest.password || "",
      duration: contest.duration || 0,
    });
    setEditContestId(contest.id || contest._id || null);
  };

  const handleDeleteContest = async (id: string) => {
    try {
      await deleteContest(id);
      if (selectedContestId === id) setSelectedContestId("practice");
      await fetchData();
    } catch {
      setError("Error deleting contest");
    }
  };

  const filteredProblems = problems.filter((p) => {
    if (selectedContestId === "practice") {
      const assigned = new Set<string>();
      contests.forEach((c) => (c.problems || []).forEach((pid: string) => assigned.add(pid)));
      return !assigned.has(p.id);
    }
    const contest = contests.find((c) => (c.id || c._id) === selectedContestId);
    return contest ? (contest.problems || []).includes(p.id) : false;
  });

  const toggleProblemContestSelection = (problemId: string, contestId: string) => {
    setProblemContestSelections((prev) => {
      const prevSet = prev[problemId] || new Set<string>();
      const newSet = new Set(prevSet);
      if (newSet.has(contestId)) newSet.delete(contestId);
      else newSet.add(contestId);
      return { ...prev, [problemId]: newSet };
    });
  };

  const handleAssignProblemToContests = async (problemId: string) => {
    const selectedContestIds = problemContestSelections[problemId];
    if (!selectedContestIds || selectedContestIds.size === 0) {
      setError("Select at least one contest.");
      return;
    }
    try {
      for (const contestId of selectedContestIds) {
        await addProblemToContest(contestId, problemId);
      }
      setError("");
      setProblemContestSelections((prev) => ({ ...prev, [problemId]: new Set() }));
      await fetchData();
    } catch (err) {
      setError("Error assigning problem to contests.");
      console.error(err);
    }
  };

  const handleRemoveProblemFromContest = async (contestId: string, problemId: string) => {
    try {
      const contest = contests.find((c) => (c.id || c._id) === contestId);
      if (!contest) return;
      const updatedProblems = (contest.problems || []).filter((pid: string) => pid !== problemId);
      await updateContest(contest.id || contest._id, { ...contest, problems: updatedProblems });
      await fetchData();
      setError("");
    } catch (err) {
      setError("Error removing problem from contest.");
      console.error(err);
    }
  };

  const isProblemAssignedToContest = (problemId: string, contestId: string) => {
    const contest = contests.find((c) => (c.id || c._id) === contestId);
    return contest ? (contest.problems || []).includes(problemId) : false;
  };

  // ----- Render Sections -----
  const renderUserSection = () => (
    <div className="space-y-6">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-white">
            {editUserId ? "Edit User" : "Add User"}
          </h2>
          {editUserId && (
            <button
              type="button"
              onClick={() => {
                setEditUserId(null);
                setNewUser({ id: "", name: "", email: "", password: "", type: "user" });
              }}
              className="text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className={labelClass}>Custom ID (optional)</label>
            <input
              className={inputClass}
              placeholder="local|..."
              value={newUser.id}
              onChange={(e) => setNewUser({ ...newUser, id: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Name</label>
            <input
              className={inputClass}
              placeholder="Jane Doe"
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Email</label>
            <input
              className={inputClass}
              placeholder="jane@example.com"
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>
              {editUserId ? "New Password (optional)" : "Password"}
            </label>
            <input
              type="password"
              className={inputClass}
              placeholder="••••••"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Role</label>
            <select
              className={inputClass}
              value={newUser.type}
              onChange={(e) => setNewUser({ ...newUser, type: e.target.value })}
            >
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={handleUserSave}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition cursor-pointer"
          >
            {editUserId ? "Update User" : "Add User"}
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">All Users ({users.length})</h3>
        </div>
        <div className="divide-y divide-zinc-800/70">
          {users.map((user) => (
            <div
              key={user.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-900/70 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-white truncate">{user.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                      user.type === "admin"
                        ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/25"
                        : "bg-zinc-800 text-zinc-300 border-zinc-700"
                    }`}
                  >
                    {user.type}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 truncate mt-0.5">{user.email}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleEditUser(user)}
                  className="px-3 py-1.5 rounded-lg border border-zinc-700 hover:bg-zinc-800 text-xs font-medium text-zinc-200 cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteUser(user.id)}
                  className="px-3 py-1.5 rounded-lg border border-rose-500/30 hover:bg-rose-500/10 text-xs font-medium text-rose-300 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderProblemSection = () => (
    <div className="space-y-6">
      {/* Create / Edit Problem Form */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">
            {editProblemId ? "Edit Problem" : "Create Problem"}
          </h2>
          {editProblemId && (
            <button
              type="button"
              onClick={() => {
                setEditProblemId(null);
                setNewProblem({
                  id: "",
                  title: "",
                  description: "",
                  score: 0,
                  codeBase: "",
                  boilerplates: emptyLangMap(),
                  drivers: emptyLangMap(),
                  testcases: [{ input: "", output: "" }],
                  constraintLimit: 0,
                });
              }}
              className="text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="title" className={labelClass}>
              Title
            </label>
            <input
              id="title"
              type="text"
              className={inputClass}
              placeholder="Two Sum"
              value={newProblem.title}
              onChange={(e) => setNewProblem({ ...newProblem, title: e.target.value })}
            />
          </div>

          <div>
            <label htmlFor="score" className={labelClass}>
              Score (pts)
            </label>
            <input
              id="score"
              type="number"
              className={inputClass}
              placeholder="100"
              value={newProblem.score}
              onChange={(e) => setNewProblem({ ...newProblem, score: Number(e.target.value) })}
              onWheel={(e) => e.currentTarget.blur()}
              min={0}
            />
          </div>

          <div>
            <label htmlFor="constraintLimit" className={labelClass}>
              Min Similarity (%)
            </label>
            <input
              id="constraintLimit"
              type="number"
              className={inputClass}
              placeholder="0 - 100"
              value={newProblem.constraintLimit}
              onChange={(e) =>
                setNewProblem({ ...newProblem, constraintLimit: Number(e.target.value) })
              }
              onWheel={(e) => e.currentTarget.blur()}
              min={0}
            />
          </div>
        </div>

        <div>
          <label htmlFor="description" className={labelClass}>
            Description
          </label>
          <textarea
            id="description"
            rows={3}
            className={`${inputClass} resize-y`}
            placeholder="Describe the problem statement, input/output format, and constraints..."
            value={newProblem.description}
            onChange={(e) => setNewProblem({ ...newProblem, description: e.target.value })}
          />
        </div>

        <div>
          <label className={labelClass}>Base Code File (optional for normal mode, required for FIASCOde)</label>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept=".js,.py,.txt,.java,.cpp,*"
              className="text-xs text-zinc-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-zinc-700 file:bg-zinc-800 file:text-zinc-200 file:text-xs file:font-medium hover:file:bg-zinc-700 cursor-pointer"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const text = await file.text();
                setNewProblem((prev) => ({ ...prev, codeBase: text }));
              }}
            />
            {newProblem.codeBase && (
              <span className="text-xs text-emerald-400 font-mono">
                Loaded ({newProblem.codeBase.length} chars)
              </span>
            )}
          </div>
        </div>

        {/* LeetCode-style Boilerplates & Hidden Drivers */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-semibold text-zinc-200">
                LeetCode-Style Starter Boilerplates & Hidden Drivers (optional)
              </h4>
              <p className="text-[11px] text-zinc-500">
                Participants only see the starter function. Use <code className="text-indigo-300">{"{{USER_CODE}}"}</code> in the hidden driver to read testcase input, call their function, and print output.
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-zinc-900 p-1 border border-zinc-800">
              {(["py", "cpp", "java"] as const).map((langKey) => (
                <button
                  key={langKey}
                  type="button"
                  onClick={() => setProblemLangTab(langKey)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition ${
                    problemLangTab === langKey
                      ? "bg-indigo-600 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {langKey === "py" ? "Python" : langKey === "cpp" ? "C++" : "Java"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>
                Starter Boilerplate ({problemLangTab.toUpperCase()}) — shown to user
              </label>
              <textarea
                rows={5}
                className={`${inputClass} font-mono text-xs resize-y`}
                placeholder="class Solution:\n    def solve(self, ...):"
                value={newProblem.boilerplates?.[problemLangTab] || ""}
                onChange={(e) =>
                  setNewProblem((prev) => ({
                    ...prev,
                    boilerplates: {
                      ...emptyLangMap(),
                      ...(prev.boilerplates || {}),
                      [problemLangTab]: e.target.value,
                    },
                  }))
                }
              />
            </div>

            <div>
              <label className={labelClass}>
                Hidden Driver ({problemLangTab.toUpperCase()}) — wraps {"{{USER_CODE}}"}
              </label>
              <textarea
                rows={5}
                className={`${inputClass} font-mono text-xs resize-y`}
                placeholder="import sys\n{{USER_CODE}}\n# read stdin, call Solution(), print result"
                value={newProblem.drivers?.[problemLangTab] || ""}
                onChange={(e) =>
                  setNewProblem((prev) => ({
                    ...prev,
                    drivers: {
                      ...emptyLangMap(),
                      ...(prev.drivers || {}),
                      [problemLangTab]: e.target.value,
                    },
                  }))
                }
              />
            </div>
          </div>
        </div>

        {/* Testcases */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-medium text-zinc-400">
              Testcases ({newProblem.testcases.length})
            </label>
            <button
              type="button"
              onClick={() =>
                setNewProblem({
                  ...newProblem,
                  testcases: [...newProblem.testcases, { input: "", output: "" }],
                })
              }
              className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-medium text-zinc-200 cursor-pointer"
            >
              + Add Testcase
            </button>
          </div>

          <div className="space-y-2.5">
            {newProblem.testcases.map((tc: AdminTestcase, idx: number) => (
              <div key={idx} className="flex flex-col sm:flex-row gap-2 items-start">
                <textarea
                  rows={2}
                  className={`${inputClass} font-mono text-xs flex-1`}
                  placeholder={`Input ${idx + 1}`}
                  value={tc.input}
                  onChange={(e) => {
                    const testcases = [...newProblem.testcases];
                    testcases[idx].input = e.target.value;
                    setNewProblem({ ...newProblem, testcases });
                  }}
                />
                <textarea
                  rows={2}
                  className={`${inputClass} font-mono text-xs flex-1`}
                  placeholder={`Expected Output ${idx + 1}`}
                  value={tc.output}
                  onChange={(e) => {
                    const testcases = [...newProblem.testcases];
                    testcases[idx].output = e.target.value;
                    setNewProblem({ ...newProblem, testcases });
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    const testcases = newProblem.testcases.filter((_: AdminTestcase, i: number) => i !== idx);
                    setNewProblem({
                      ...newProblem,
                      testcases: testcases.length ? testcases : [{ input: "", output: "" }],
                    });
                  }}
                  disabled={newProblem.testcases.length === 1}
                  className="px-2.5 py-2 rounded-lg border border-zinc-800 hover:border-rose-500/40 hover:bg-rose-500/10 text-zinc-400 hover:text-rose-300 text-xs disabled:opacity-30 cursor-pointer"
                  title="Remove testcase"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={handleProblemSave}
            className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition cursor-pointer"
          >
            {editProblemId ? "Update Problem" : "Save Problem"}
          </button>
        </div>
      </div>

      {/* Filtered Problems List */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">
            {selectedContestId === "practice"
              ? `Unassigned Problems (${filteredProblems.length})`
              : `Contest Problems (${filteredProblems.length})`}
          </h3>
          <select
            className="px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
            value={selectedContestId}
            onChange={(e) => setSelectedContestId(e.target.value)}
          >
            <option value="practice">Unassigned Problems</option>
            {contests.map((contest) => (
              <option key={contest.id || contest._id} value={contest.id || contest._id}>
                {contest.name}
              </option>
            ))}
          </select>
        </div>

        {filteredProblems.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">
            No problems in this filter.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/70">
            {filteredProblems.map((problem) => (
              <div
                key={problem.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-900/70 transition-colors"
              >
                <div>
                  <div className="text-sm font-medium text-white">{problem.title}</div>
                  <div className="text-xs text-zinc-400 font-mono mt-0.5">
                    {problem.score} pts • Min Similarity: {problem.constraintLimit}%
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleEditProblem(problem)}
                    className="px-3 py-1.5 rounded-lg border border-zinc-700 hover:bg-zinc-800 text-xs font-medium text-zinc-200 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProblem(problem.id)}
                    className="px-3 py-1.5 rounded-lg border border-rose-500/30 hover:bg-rose-500/10 text-xs font-medium text-rose-300 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Assign Problems to Contests */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800">
          <h3 className="text-sm font-semibold text-white">Assign Problems to Contests</h3>
        </div>
        {problems.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">No problems created yet.</div>
        ) : (
          <div className="divide-y divide-zinc-800/70 max-h-[380px] overflow-y-auto">
            {problems.map((problem) => {
              const hasSelection =
                problemContestSelections[problem.id] &&
                problemContestSelections[problem.id].size > 0;
              return (
                <div
                  key={problem.id}
                  className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{problem.title}</div>
                    <div className="text-[11px] text-zinc-500 font-mono">{problem.score} pts</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {contests.map((contest) => {
                      const contestId = contest.id || contest._id;
                      const isAssigned = isProblemAssignedToContest(problem.id, contestId);
                      const isSelected =
                        problemContestSelections[problem.id]?.has(contestId) || false;

                      return (
                        <label
                          key={contestId}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer select-none transition ${
                            isAssigned
                              ? "bg-zinc-900 border-zinc-800 text-zinc-500 cursor-default"
                              : isSelected
                              ? "bg-indigo-600/20 border-indigo-500 text-indigo-200"
                              : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={isAssigned}
                            checked={isAssigned || isSelected}
                            onChange={() => toggleProblemContestSelection(problem.id, contestId)}
                            className="accent-indigo-500"
                          />
                          <span>{contest.name}</span>
                        </label>
                      );
                    })}

                    <button
                      type="button"
                      disabled={!hasSelection}
                      onClick={() => handleAssignProblemToContests(problem.id)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition cursor-pointer disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed"
                    >
                      Assign
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  const renderContestSection = () => (
    <div className="space-y-6">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-white">
            {editContestId ? "Edit Contest" : "Create Contest"}
          </h2>
          {editContestId && (
            <button
              type="button"
              onClick={() => {
                setEditContestId(null);
                setNewContest({ id: "", name: "", start: null, end: null, password: "", duration: 0 });
              }}
              className="text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className={labelClass}>Contest Name</label>
            <input
              className={inputClass}
              placeholder="Weekly Round #1"
              value={newContest.name}
              onChange={(e) => setNewContest({ ...newContest, name: e.target.value })}
            />
          </div>

          <div>
            <label className={labelClass}>Start Date & Time</label>
            <DatePicker
              selected={newContest.start instanceof Date ? newContest.start : newContest.start ? new Date(newContest.start) : null}
              onChange={(date) => setNewContest((prev) => ({ ...prev, start: date }))}
              showTimeSelect
              timeIntervals={15}
              dateFormat="yyyy-MM-dd HH:mm"
              className={inputClass}
              placeholderText="Select start"
            />
          </div>

          <div>
            <label className={labelClass}>End Date & Time</label>
            <DatePicker
              selected={newContest.end instanceof Date ? newContest.end : newContest.end ? new Date(newContest.end) : null}
              onChange={(date) => setNewContest((prev) => ({ ...prev, end: date }))}
              showTimeSelect
              timeIntervals={15}
              dateFormat="yyyy-MM-dd HH:mm"
              className={inputClass}
              placeholderText="Select end"
            />
          </div>

          <div>
            <label className={labelClass}>Duration (minutes)</label>
            <input
              type="number"
              min={0}
              value={newContest.duration}
              onChange={(e) =>
                setNewContest((prev) => ({ ...prev, duration: Number(e.target.value) }))
              }
              className={inputClass}
              placeholder="60"
            />
          </div>

          <div>
            <label className={labelClass}>Access Password (optional)</label>
            <input
              type="password"
              value={newContest.password}
              onChange={(e) =>
                setNewContest((prev) => ({ ...prev, password: e.target.value }))
              }
              placeholder="Leave blank if open"
              className={inputClass}
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={handleContestSave}
            className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition cursor-pointer"
          >
            {editContestId ? "Update Contest" : "Create Contest"}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {contests.map((contest) => (
          <div
            key={contest.id || contest._id}
            className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 flex flex-col gap-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">{contest.name}</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {new Date(contest.start).toLocaleString()} — {new Date(contest.end).toLocaleString()}
                  {contest.duration ? ` • ${contest.duration} min` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleEditContest(contest)}
                  className="px-3 py-1.5 rounded-lg border border-zinc-700 hover:bg-zinc-800 text-xs font-medium text-zinc-200 cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteContest(contest.id || contest._id)}
                  className="px-3 py-1.5 rounded-lg border border-rose-500/30 hover:bg-rose-500/10 text-xs font-medium text-rose-300 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-800/80">
              {contest.problems && contest.problems.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {contest.problems.map((pid: string) => {
                    const problem = problems.find((p) => p.id === pid);
                    return (
                      <span
                        key={pid}
                        className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-300"
                      >
                        <span>{problem ? problem.title : pid}</span>
                        {problem && (
                          <button
                            type="button"
                            onClick={() => handleRemoveProblemFromContest(contest.id || contest._id, pid)}
                            className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                            title="Remove problem from contest"
                          >
                            ✕
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <span className="text-xs text-zinc-500 italic">No problems assigned</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-bold tracking-tight text-white">
              FIASCO<span className="text-indigo-400">de</span>
            </span>
            <span className="text-zinc-700">/</span>
            <span className="text-sm font-medium text-zinc-300">Admin</span>
          </div>

          <div className="flex items-center gap-3">
            {/* AI Hint Toggle */}
            <button
              type="button"
              onClick={toggleAiAssistance}
              disabled={aiToggleLoading}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer disabled:opacity-50 ${
                aiAssistanceEnabled
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-zinc-900 border-zinc-800 text-zinc-400"
              }`}
              title="Toggle AI Assistance for Code Editor users"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  aiAssistanceEnabled ? "bg-emerald-400" : "bg-zinc-500"
                }`}
              />
              <span>AI Hints: {aiAssistanceEnabled ? "On" : "Off"}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/editor?isAdminTest=true")}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition cursor-pointer"
            >
              Test Editor →
            </button>

            <button
              type="button"
              onClick={() => auth?.logout?.()}
              className="px-3 py-1.5 rounded-lg border border-zinc-800 hover:bg-zinc-900 text-xs font-medium text-zinc-300 transition cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-6 py-8 flex-1">
        {/* Segmented Navigation Tabs */}
        <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
          <div className="inline-flex p-1 rounded-xl bg-zinc-900 border border-zinc-800">
            {(["users", "problems", "contests"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setView(tab)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold capitalize transition cursor-pointer ${
                  view === tab
                    ? "bg-zinc-800 text-white shadow-sm"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {view === "users"
          ? renderUserSection()
          : view === "problems"
          ? renderProblemSection()
          : renderContestSection()}
      </main>
    </div>
  );
}
