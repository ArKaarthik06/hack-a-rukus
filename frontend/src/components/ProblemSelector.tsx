import React, { useState } from "react";

export default function ProblemSelector({
  problems,
  selectedIndex,
  onSelectProblem,
}) {
  const [search, setSearch] = useState("");

  const filtered = problems
    .map((p, idx) => ({ p, idx }))
    .filter(({ p }) =>
      p.title?.toLowerCase().includes(search.trim().toLowerCase())
    );

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {problems.length > 3 && (
        <div className="p-3 border-b border-zinc-800">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter problems..."
            className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
      )}

      <ul className="overflow-y-auto flex-1 divide-y divide-zinc-800/60">
        {filtered.length === 0 ? (
          <li className="px-4 py-8 text-center text-xs text-zinc-500">
            No matching problems
          </li>
        ) : (
          filtered.map(({ p, idx }) => {
            const isSelected = idx === selectedIndex;
            return (
              <li
                key={p.id}
                onClick={() => onSelectProblem(idx)}
                className={`cursor-pointer px-4 py-3.5 select-none transition-colors border-l-2 ${
                  isSelected
                    ? "bg-indigo-500/10 border-indigo-500 text-white"
                    : "border-transparent text-zinc-300 hover:bg-zinc-800/50 hover:text-white"
                }`}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectProblem(idx);
                  }
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium truncate">
                    <span className="text-zinc-500 font-mono mr-2 text-xs">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    {p.title}
                  </span>
                  <span className="shrink-0 px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700 text-[11px] font-mono text-indigo-300">
                    {p.score} pts
                  </span>
                </div>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
