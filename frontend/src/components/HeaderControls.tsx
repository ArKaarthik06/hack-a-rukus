import React from "react";

export default function HeaderControls({
  problems,
  selectedIndex,
  contestName,
  isAdmin,
  adminTestMode,
  timeLeftFormatted,
  setShowLeaderboard,
  setShowContestRegister,
  setSubmissions,
  setSidebarOpen,
  onGoAdmin,
  onLogout,
}) {
  const activeProblem =
    selectedIndex !== null && problems?.[selectedIndex]
      ? problems[selectedIndex]
      : null;

  return (
    <header className="h-13 shrink-0 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur-md px-3 sm:px-4 flex items-center justify-between gap-3">
      {/* Left: Brand + Problem Drawer Toggle + Context */}
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="hidden sm:inline font-bold tracking-tight text-sm text-white shrink-0">
          FIASCO<span className="text-indigo-400">de</span>
        </span>

        <span className="hidden sm:inline text-zinc-700">/</span>

        <button
          type="button"
          onClick={() => setSidebarOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-100 transition cursor-pointer min-w-0"
          title="Browse problems"
        >
          <svg
            className="w-3.5 h-3.5 text-indigo-400 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h10" />
          </svg>
          <span className="truncate max-w-[160px] sm:max-w-[220px]">
            {activeProblem
              ? `${selectedIndex + 1}. ${activeProblem.title}`
              : `Problems (${problems?.length || 0})`}
          </span>
        </button>

        {isAdmin && adminTestMode ? (
          <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 shrink-0">
            Admin Test Mode
          </span>
        ) : contestName ? (
          <span className="hidden lg:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-zinc-900 text-zinc-400 border border-zinc-800 truncate max-w-[180px]">
            {contestName}
          </span>
        ) : null}
      </div>

      {/* Right: Navigation + Timer + Logout */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {timeLeftFormatted && (
          <div
            className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 font-mono text-xs font-semibold"
            title="Remaining contest session time"
          >
            {timeLeftFormatted}
          </div>
        )}

        <button
          type="button"
          onClick={() => setSubmissions(true)}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-900 transition cursor-pointer"
        >
          Submissions
        </button>

        <button
          type="button"
          onClick={() => setShowLeaderboard(true)}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-900 transition cursor-pointer"
        >
          Leaderboard
        </button>

        <button
          type="button"
          onClick={() => setShowContestRegister(true)}
          className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition cursor-pointer"
        >
          Contests
        </button>

        {isAdmin && onGoAdmin && (
          <button
            type="button"
            onClick={onGoAdmin}
            className="hidden sm:inline-flex px-2.5 py-1.5 rounded-lg bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/30 text-xs font-medium text-indigo-300 transition cursor-pointer"
          >
            Admin
          </button>
        )}

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 transition cursor-pointer"
          >
            Logout
          </button>
        )}
      </div>
    </header>
  );
}
