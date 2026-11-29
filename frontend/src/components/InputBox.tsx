import React from "react";

export default function InputBox({ input, setInput }) {
  return (
    <textarea
      id="input-area"
      value={input}
      onChange={(e) => setInput(e.target.value)}
      placeholder="Enter custom stdin input here..."
      className="w-full h-full min-h-[96px] p-3 bg-zinc-950 border border-zinc-800 rounded-lg resize-none focus:outline-none focus:border-indigo-500 text-zinc-100 placeholder-zinc-600 font-mono text-xs leading-relaxed"
    />
  );
}
