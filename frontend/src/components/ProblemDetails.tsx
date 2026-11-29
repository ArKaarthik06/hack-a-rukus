import React from "react";

export default function ProblemDetails({ problem, onUseSampleInput }) {
  if (!problem) {
    return (
      <div className="h-full flex items-center justify-center text-zinc-500 text-sm">
        Select a problem from the menu to get started.
      </div>
    );
  }

  return (
    <article className="space-y-6">
      {/* Title & Metadata Badges */}
      <div>
        <div className="flex flex-wrap items-center gap-2 mb-2.5">
          <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-indigo-300 text-xs font-mono font-medium">
            {problem.score} pts
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-zinc-300 text-xs font-mono">
            Min Similarity: {problem.constraintLimit}%
          </span>
        </div>
        <h2 className="text-xl font-bold text-white tracking-tight">
          {problem.title}
        </h2>
      </div>

      {/* Description */}
      <div className="text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">
        {(problem.description || "").replace(/\\n/g, "\n")}
      </div>

      {/* Sample Testcases */}
      {problem.testcases?.length > 0 && (
        <div className="space-y-3 pt-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Sample Test Cases
          </h3>
          <div className="space-y-3">
            {problem.testcases.slice(0, 2).map((tc, i) => {
              const formattedInput = (tc.input || "").replace(/\\n/g, "\n");
              const formattedOutput = (tc.output || "").replace(/\\n/g, "\n");
              return (
                <div
                  key={i}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/60 overflow-hidden"
                >
                  <div className="px-3.5 py-2 border-b border-zinc-800/80 bg-zinc-900 flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-400">
                      Example {i + 1}
                    </span>
                    {onUseSampleInput && formattedInput && (
                      <button
                        type="button"
                        onClick={() => onUseSampleInput(formattedInput)}
                        className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300 transition cursor-pointer"
                      >
                        Load into Input
                      </button>
                    )}
                  </div>
                  <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                    <div>
                      <div className="text-[11px] text-zinc-500 mb-1">Input</div>
                      <pre className="bg-zinc-950 border border-zinc-800/80 rounded-lg p-2.5 text-zinc-200 whitespace-pre-wrap break-words">
                        {formattedInput || "(empty)"}
                      </pre>
                    </div>
                    <div>
                      <div className="text-[11px] text-zinc-500 mb-1">Expected Output</div>
                      <pre className="bg-zinc-950 border border-zinc-800/80 rounded-lg p-2.5 text-emerald-300 whitespace-pre-wrap break-words">
                        {formattedOutput}
                      </pre>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
}
