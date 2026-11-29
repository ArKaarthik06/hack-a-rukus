import React from "react";

export default function OutputConsole({ output, status = "idle" }) {
  const colorClass =
    status === "error"
      ? "text-rose-300"
      : status === "success"
      ? "text-emerald-300"
      : "text-zinc-300";

  return (
    <div className="w-full h-full min-h-[96px] p-3 bg-zinc-950 border border-zinc-800 rounded-lg overflow-auto font-mono text-xs leading-relaxed whitespace-pre-wrap">
      {output ? (
        <span className={colorClass}>{output}</span>
      ) : (
        <span className="text-zinc-500">
          Run or submit your code to see execution output here.
        </span>
      )}
    </div>
  );
}
