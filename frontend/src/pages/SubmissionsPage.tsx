import React, { useEffect, useState } from "react";
import { readSubmissions } from "../api/submissions";

interface Submission {
  submissionId: string;
  problem: string;
  user: string;
  username: string;
  contestId?: string | null;
  score: number;
  result: string;
  time?: number;
  memory?: number;
  submittedAt: string;
}

interface UserSubmissionsPageProps {
  userId: string;
  problems: Array<{ id: string; title: string }>;
  onBack?: () => void;
}

const VERDICT_STYLES: Record<string, string> = {
  Accepted: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
  "Wrong Answer": "bg-rose-500/10 text-rose-300 border-rose-500/25",
  "Compilation Error": "bg-amber-500/10 text-amber-300 border-amber-500/25",
  "Runtime Error": "bg-amber-500/10 text-amber-300 border-amber-500/25",
  "Time Limit Exceeded": "bg-orange-500/10 text-orange-300 border-orange-500/25",
};

export default function SubmissionsPage({ userId, problems, onBack }: UserSubmissionsPageProps) {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);

  const problemName = (problemId: string) =>
    problems.find((p) => p.id === problemId)?.title || problemId;

  useEffect(() => {
    setLoading(true);
    readSubmissions()
      .then((allSubs: Submission[]) => {
        const userSubs = (allSubs || []).filter((sub) => sub.user === userId);
        userSubs.sort(
          (a, b) =>
            new Date(b.submittedAt || 0).getTime() -
            new Date(a.submittedAt || 0).getTime()
        );
        setSubmissions(userSubs);
      })
      .catch((err) => {
        setSubmissions([]);
        console.error("Failed to load user submissions:", err);
      })
      .finally(() => setLoading(false));
  }, [userId]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                onClick={onBack}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium transition cursor-pointer"
              >
                <span>←</span>
                <span>Back to Editor</span>
              </button>
            )}
            <span className="text-zinc-600">/</span>
            <h1 className="text-sm font-semibold text-zinc-200">Your Submissions</h1>
          </div>
          <span className="text-xs text-zinc-400">
            {submissions.length} {submissions.length === 1 ? "submission" : "submissions"}
          </span>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto px-6 py-10 flex-1">
        {loading ? (
          <div className="flex items-center justify-center py-24 gap-3 text-sm text-zinc-400">
            <span className="h-4 w-4 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
            <span>Loading submissions...</span>
          </div>
        ) : submissions.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-12 text-center">
            <h2 className="text-lg font-semibold text-white mb-1">No submissions yet</h2>
            <p className="text-sm text-zinc-400">
              Submit your solution in the editor to see verdict history here.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-zinc-900 border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-5 py-3.5">Submitted</th>
                  <th className="px-5 py-3.5">Problem</th>
                  <th className="px-5 py-3.5 text-right">Score</th>
                  <th className="px-5 py-3.5 text-right">Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {submissions.map((sub) => {
                  const badgeStyle =
                    VERDICT_STYLES[sub.result] ||
                    "bg-zinc-800 text-zinc-300 border-zinc-700";
                  return (
                    <tr
                      key={sub.submissionId}
                      className="hover:bg-zinc-900/70 transition-colors"
                    >
                      <td className="px-5 py-3.5 text-xs text-zinc-400 whitespace-nowrap">
                        {sub.submittedAt
                          ? new Date(sub.submittedAt).toLocaleString()
                          : "-"}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-zinc-100">
                        {problemName(sub.problem)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-zinc-200">
                        {sub.score}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${badgeStyle}`}
                        >
                          {sub.result}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
