import React, { useEffect, useState } from "react";
import { readSubmissions } from "../api/submissions";
import {
  calculateLeaderboard,
  type LeaderboardEntry,
  type Contest,
} from "../api/leaderboard";

interface LeaderboardPageProps {
  contestId: string;
  contests: Contest[];
  onBack?: () => void;
}

export default function LeaderboardPage({
  contestId,
  contests,
  onBack,
}: LeaderboardPageProps) {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const contest = contests.find((c) => c.id === contestId);
  const contestProblemIds = React.useMemo(
    () => contest?.problems ?? [],
    [contest]
  );

  useEffect(() => {
    if (!contestProblemIds.length) {
      setLeaderboard([]);
      setLoading(false);
      return;
    }

    const loadLeaderboard = async () => {
      setLoading(true);
      try {
        const submissions = await readSubmissions();
        if (Array.isArray(submissions)) {
          const leaderboardData = calculateLeaderboard(submissions, contestProblemIds);
          setLeaderboard(leaderboardData);
        } else {
          setLeaderboard([]);
        }
      } catch (error) {
        console.error("Failed to load leaderboard:", error);
        setLeaderboard([]);
      } finally {
        setLoading(false);
      }
    };

    loadLeaderboard();
  }, [contestProblemIds]);

  const getRankBadge = (rank: number) => {
    if (rank === 1) return <span className="text-amber-400 font-bold">#1</span>;
    if (rank === 2) return <span className="text-zinc-300 font-bold">#2</span>;
    if (rank === 3) return <span className="text-amber-600 font-bold">#3</span>;
    return <span className="text-zinc-500">#{rank}</span>;
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => (onBack ? onBack() : window.history.back())}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium transition cursor-pointer"
              aria-label="Back to Editor"
            >
              <span>←</span>
              <span>Back to Editor</span>
            </button>
            <span className="text-zinc-600">/</span>
            <h1 className="text-sm font-semibold text-zinc-200">Leaderboard</h1>
          </div>
          <span className="text-xs text-zinc-400">
            {leaderboard.length} {leaderboard.length === 1 ? "participant" : "participants"}
          </span>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto px-6 py-10 flex-1">
        {loading ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-center py-24 gap-3 text-sm text-zinc-400"
          >
            <span className="h-4 w-4 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
            <span>Loading standings...</span>
          </div>
        ) : !leaderboard.length ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-12 text-center">
            <h2 className="text-lg font-semibold text-white mb-1">No standings yet</h2>
            <p className="text-sm text-zinc-400">
              Accepted submissions for this contest will appear here.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 overflow-hidden">
            <table aria-label="Contest leaderboard" className="w-full text-sm text-left">
              <thead className="bg-zinc-900 border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-5 py-3.5 text-center w-20">Rank</th>
                  <th className="px-5 py-3.5">Participant</th>
                  <th className="px-5 py-3.5 text-right w-28">Score</th>
                  <th
                    className="px-5 py-3.5 text-right w-48"
                    title="Average percentile of solution times"
                  >
                    Avg. Speed Percentile
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {leaderboard.map((entry, index) => (
                  <tr
                    key={entry.user || index}
                    className="hover:bg-zinc-900/70 transition-colors"
                  >
                    <td
                      className="px-5 py-3.5 text-center font-mono whitespace-nowrap"
                      aria-label={`Rank ${index + 1}`}
                    >
                      {getRankBadge(index + 1)}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-zinc-100">{entry.username}</td>
                    <td className="px-5 py-3.5 text-right font-mono font-semibold text-indigo-300">
                      {entry.totalScore}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-zinc-300">
                      {entry.avgTimePercentile.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
