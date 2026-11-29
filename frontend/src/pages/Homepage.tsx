import React, { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../api/authuser";

function HomePage() {
  const {
    isAuthenticated,
    error,
    login,
    signup,
    logout,
    isLoading,
    type,
    user,
  } = useContext(AuthContext);

  const navigate = useNavigate();
  const [authMode, setAuthMode] = useState<"login" | "signup" | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const openModal = (mode: "login" | "signup") => {
    setFormError("");
    setAuthMode(mode);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      if (authMode === "signup") {
        await signup(name, email, password);
      } else {
        await login(email, password);
      }
      setAuthMode(null);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-300 flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm">
          <span className="h-4 w-4 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
          <span>Loading FIASCOde...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col relative overflow-x-hidden">
      {/* Subtle background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.16),transparent_70%)]"
      />

      {/* Top Navigation */}
      <header className="relative z-10 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 font-mono font-bold text-sm">
              {"</>"}
            </div>
            <span className="font-bold tracking-tight text-lg text-white">
              FIASCO<span className="text-indigo-400">de</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <span className="hidden sm:inline text-xs text-zinc-400">
                  {user?.name || user?.email}{" "}
                  <span className="ml-1 px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700 uppercase text-[10px] tracking-wider">
                    {type}
                  </span>
                </span>
                <button
                  onClick={() => navigate(type === "admin" ? "/admin" : "/editor")}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition cursor-pointer"
                >
                  {type === "admin" ? "Admin Dashboard" : "Open Editor"}
                </button>
                <button
                  onClick={logout}
                  className="px-3.5 py-2 rounded-lg border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900 text-zinc-300 text-sm font-medium transition cursor-pointer"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => openModal("login")}
                  className="px-4 py-2 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-900 text-sm font-medium transition cursor-pointer"
                >
                  Login
                </button>
                <button
                  onClick={() => openModal("signup")}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition cursor-pointer"
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {error && (
        <div className="relative z-10 max-w-6xl mx-auto w-full px-6 pt-4">
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
            Error: {error.message}
          </div>
        </div>
      )}

      {/* Hero Section */}
      <main className="relative z-10 flex-1">
        <section className="max-w-4xl mx-auto px-6 pt-20 pb-16 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium mb-6">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
            Real-time Multi-Language Judge & AI Hints
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white mb-5 leading-tight">
            Code. Compete.{" "}
            <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
              Break Things Right.
            </span>
          </h1>

          <p className="text-zinc-400 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed mb-9">
            FIASCOde is an online coding arena for classic problem solving and constrained
            error-injection challenges—featuring instant Python, Java &amp; C++ judging, live
            leaderboards, and standardized AI hints.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {isAuthenticated ? (
              <button
                onClick={() => navigate(type === "admin" ? "/admin" : "/editor")}
                className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/20 transition cursor-pointer"
              >
                {type === "admin" ? "Go to Admin Dashboard →" : "Enter Coding Arena →"}
              </button>
            ) : (
              <>
                <button
                  onClick={() => openModal("signup")}
                  className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/20 transition cursor-pointer"
                >
                  Create Free Account
                </button>
                <button
                  onClick={() => openModal("login")}
                  className="px-6 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 font-semibold text-sm transition cursor-pointer"
                >
                  Sign In
                </button>
              </>
            )}
          </div>
        </section>

        {/* Contest Modes & Rules */}
        <section className="max-w-5xl mx-auto px-6 pb-20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
            <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-6">
              <div className="text-xs font-semibold uppercase tracking-wider text-indigo-400 mb-2">
                Mode 01
              </div>
              <h2 className="text-xl font-bold text-white mb-2">Normal Contest</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Solve algorithmic coding problems against hidden testcases in Python, Java, or
                C++, ranked by score and solve-time percentile.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-6">
              <div className="text-xs font-semibold uppercase tracking-wider text-violet-400 mb-2">
                Mode 02
              </div>
              <h2 className="text-xl font-bold text-white mb-2">FIASCOde Contest</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Modify an existing codebase within strict similarity constraints—no arbitrary
                rewrites, and no manual <code className="text-zinc-200">throw</code> or{" "}
                <code className="text-zinc-200">raise</code> shortcuts.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/30 p-6">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-300 mb-4">
              How It Works
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 text-sm text-zinc-400">
              <div>
                <p className="font-semibold text-zinc-200 mb-1">1. Register for a Contest</p>
                <p>Join one active contest at a time (password-protected if required by your host).</p>
              </div>
              <div>
                <p className="font-semibold text-zinc-200 mb-1">2. Code Within Limits</p>
                <p>Test custom inputs, keep similarity above the minimum threshold, and use AI hints when stuck.</p>
              </div>
              <div>
                <p className="font-semibold text-zinc-200 mb-1">3. Climb the Leaderboard</p>
                <p>Track all your submission verdicts and compare scores and speed in real time.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-zinc-900 py-5 text-center text-xs text-zinc-500">
        &copy; {new Date().getFullYear()} FIASCOde. Real-time Online Judge.
      </footer>

      {/* Auth Modal */}
      {authMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setAuthMode(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-800 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold text-white">
                  {authMode === "login" ? "Welcome back" : "Create your account"}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {authMode === "login"
                    ? "Sign in to access contests and the editor."
                    : "Join FIASCOde to compete and submit solutions."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthMode(null)}
                className="h-8 w-8 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition cursor-pointer"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {authMode === "signup" && (
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jane Doe"
                    className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              {formError && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white transition disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? "Please wait..."
                  : authMode === "login"
                  ? "Login"
                  : "Sign Up"}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-zinc-800 text-center text-xs text-zinc-400">
              {authMode === "login" ? (
                <>
                  Don&apos;t have an account?{" "}
                  <button
                    type="button"
                    onClick={() => openModal("signup")}
                    className="text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer"
                  >
                    Sign Up
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => openModal("login")}
                    className="text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer"
                  >
                    Login
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default HomePage;
