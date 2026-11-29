import React, { useEffect, useState, useContext } from "react";
import {
  readContests,
  registerUser,
  unregisterUserFromContest,
  validateContestPassword,
} from "../api/contests";
import { updateUserContest } from "../api/users";
import { AuthContext } from "../api/authuser";
import { useContestSession } from "../api/CreateSessionContext";
import { RequireAuth } from "../components/RequireAuth";
import { useNavigate } from "react-router-dom";

interface ContestItem {
  id?: string;
  _id?: string;
  name: string;
  start: string;
  end: string;
  duration?: number;
  password?: string;
  hasPassword?: boolean;
  participants?: string[];
}

export default function ContestRegisterPage({ onBack }: { onBack?: () => void } = {}) {
  const navigate = useNavigate();
  const { startSession } = useContestSession();
  const [contests, setContests] = useState<ContestItem[]>([]);
  const [userContests, setUserContests] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [selectedContestToStart, setSelectedContestToStart] = useState<ContestItem | null>(null);
  const [passwordInput, setPasswordInput] = useState("");
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  const { user, logout, refreshUser } = useContext(AuthContext);
  const userId = user?.sub;

  useEffect(() => {
    if (!userId) return;
    async function fetchContests() {
      try {
        const contestsData = await readContests();
        setContests(contestsData || []);

        const registeredIds = (contestsData || [])
          .filter((c: ContestItem) => c.participants?.includes(userId))
          .map((c: ContestItem) => c.id || c._id || "");

        setUserContests(registeredIds);
      } catch (err) {
        console.error("Failed to load contests:", err);
      }
    }
    fetchContests();
  }, [userId]);

  const registerAndUpdate = async (contestId: string) => {
    setLoading(true);
    setMessage(null);
    try {
      await registerUser(contestId, userId);
      await updateUserContest(userId, contestId);
      await refreshUser?.();
      setUserContests([contestId]);
      setMessage({ text: "Successfully registered for the contest.", type: "success" });
    } catch (err) {
      setMessage({ text: "Registration failed. Please try again.", type: "error" });
      console.error(err);
    } finally {
      setLoading(false);
      setShowPasswordPrompt(false);
    }
  };

  const handleRegister = async (contest: ContestItem) => {
    if (contest.hasPassword || contest.password) {
      setSelectedContestToStart(contest);
      setPasswordInput("");
      setPasswordError("");
      setShowPasswordPrompt(true);
    } else {
      registerAndUpdate(contest.id || contest._id);
    }
  };

  const handleUnregister = async (contestId: string) => {
    setLoading(true);
    setMessage(null);
    try {
      await unregisterUserFromContest(contestId, userId);
      await updateUserContest(userId, null);
      await refreshUser?.();
      setUserContests([]);
      setMessage({ text: "You have left the contest.", type: "success" });
    } catch (err) {
      setMessage({ text: "Unregistration failed. Please try again.", type: "error" });
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const now = new Date();

  const handleStartClick = (contest: ContestItem) => {
    if (contest.hasPassword || contest.password) {
      setSelectedContestToStart(contest);
      setPasswordInput("");
      setPasswordError("");
      setShowPasswordPrompt(true);
    } else if (onBack) {
      onBack();
    } else {
      navigate(-1);
    }
  };

  const handlePasswordSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setPasswordError("");
    setLoading(true);
    try {
      const data = await validateContestPassword(
        selectedContestToStart.id || selectedContestToStart._id,
        passwordInput
      );

      if (data.valid) {
        await registerAndUpdate(selectedContestToStart.id || selectedContestToStart._id);
        const durationMinutes: number = selectedContestToStart.duration || 0;
        if (durationMinutes > 0) {
          startSession(durationMinutes);
        }
        if (onBack) {
          onBack();
        } else {
          navigate(-1);
        }
      } else {
        setPasswordError("Invalid password. Please try again.");
      }
    } catch (error) {
      setPasswordError("Error validating password.");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <RequireAuth allowedTypes={["user", "admin"]}>
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
        {/* Top Bar */}
        <header className="border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md">
          <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {(userContests.length > 0 || onBack) ? (
                <button
                  onClick={() => (onBack ? onBack() : navigate("/editor"))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium transition cursor-pointer"
                  aria-label="Back to Editor"
                >
                  <span>←</span>
                  <span>Editor</span>
                </button>
              ) : (
                <span className="font-bold tracking-tight text-white">
                  FIASCO<span className="text-indigo-400">de</span>
                </span>
              )}
              <span className="text-zinc-600">/</span>
              <h1 className="text-sm font-semibold text-zinc-200">Contests</h1>
            </div>

            <button
              onClick={logout}
              className="px-3 py-1.5 rounded-lg border border-zinc-800 hover:bg-zinc-900 text-zinc-300 text-xs font-medium transition cursor-pointer"
            >
              Logout
            </button>
          </div>
        </header>

        <main className="max-w-5xl w-full mx-auto px-6 py-10 flex-1">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-white">Available Contests</h2>
            <p className="text-sm text-zinc-400 mt-1">
              Register for one active contest at a time to unlock problems in the editor.
            </p>
          </div>

          {message && (
            <div
              className={`mb-6 rounded-xl border px-4 py-3 text-sm ${
                message.type === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-rose-500/30 bg-rose-500/10 text-rose-300"
              }`}
            >
              {message.text}
            </div>
          )}

          {contests.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-12 text-center text-zinc-400 text-sm">
              No contests available right now.
            </div>
          ) : (
            <div className="space-y-3">
              {contests.map((contest) => {
                const cid = contest.id || contest._id;
                const startDate = new Date(contest.start);
                const endDate = new Date(contest.end);
                const ended = endDate < now;
                const registered = userContests.includes(cid);
                const notStartedYet = startDate > now;
                const isLive = !ended && !notStartedYet;

                return (
                  <div
                    key={cid}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/50 hover:border-zinc-700 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-base font-semibold text-white">{contest.name}</h3>
                        {isLive && (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                            Live
                          </span>
                        )}
                        {notStartedYet && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                            Upcoming
                          </span>
                        )}
                        {ended && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-800 text-zinc-400 border border-zinc-700">
                            Ended
                          </span>
                        )}
                        {(contest.hasPassword || contest.password) && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-800 text-zinc-300 border border-zinc-700">
                            Password Protected
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400">
                        {startDate.toLocaleString()} — {endDate.toLocaleString()}
                        {contest.duration ? ` • ${contest.duration} min session` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!ended && registered && (
                        <>
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-medium">
                            Registered
                          </span>
                          <button
                            onClick={() => handleStartClick(contest)}
                            disabled={loading}
                            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                          >
                            Enter Contest
                          </button>
                          <button
                            onClick={() => handleUnregister(cid)}
                            disabled={loading}
                            className="px-3 py-2 rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/10 text-xs font-medium transition cursor-pointer disabled:opacity-50"
                          >
                            Leave
                          </button>
                        </>
                      )}

                      {!ended && !registered && (
                        <button
                          onClick={() => handleRegister(contest)}
                          disabled={loading || userContests.length > 0 || notStartedYet}
                          className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed"
                        >
                          {userContests.length > 0
                            ? "Already Registered Elsewhere"
                            : notStartedYet
                            ? "Starts Soon"
                            : "Register"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        {showPasswordPrompt && (
          <div
            className="fixed inset-0 flex items-center justify-center bg-black/75 backdrop-blur-sm z-50 p-4"
            onClick={() => setShowPasswordPrompt(false)}
          >
            <form
              onSubmit={handlePasswordSubmit}
              onClick={(e) => e.stopPropagation()}
              className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl shadow-2xl w-full max-w-sm text-white"
            >
              <h3 className="text-base font-bold mb-1">Contest Password Required</h3>
              <p className="text-xs text-zinc-400 mb-4">
                Enter the access password for{" "}
                <span className="text-zinc-200 font-medium">{selectedContestToStart?.name}</span>.
              </p>
              <input
                type="password"
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-lg mb-3 bg-zinc-950 border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                placeholder="Password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
              />
              {passwordError && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2 mb-3">
                  {passwordError}
                </p>
              )}
              <div className="flex justify-end gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordPrompt(false)}
                  className="px-4 py-2 rounded-lg border border-zinc-800 hover:bg-zinc-800 text-xs font-medium text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                >
                  {loading ? "Verifying..." : "Submit"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </RequireAuth>
  );
}
