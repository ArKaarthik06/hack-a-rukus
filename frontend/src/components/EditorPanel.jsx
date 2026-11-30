import React, { useState, useEffect, useMemo, useRef } from "react";
import Editor from "@monaco-editor/react";

const LANGUAGE_BOILERPLATES = {
  py: "# Write your Python code here\n",
  java: `public class Main {\n  public static void main(String[] args) {\n    // Write your Java code here\n  }\n}\n`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n  // Write your C++ code here\n  return 0;\n}\n`,
};

export default function EditorPanel({
  code,
  setCode,
  OGcode,
  fiascode,
  language,
  setLanguage,
  onLanguageChange,
  onResetCode,
  similarityScore,
  constraintLimit = 0,
  isSubmitDisabled,
  isRunning,
  isSubmitting,
  runHandler,
  submitHandler,
}) {
  const [copied, setCopied] = useState(false);
  const [hasForbiddenKeywords, setHasForbiddenKeywords] = useState(false);
  const monacoRef = useRef(null);
  const editorRef = useRef(null);

  useEffect(() => {
    const lower = (code || "").toLowerCase();
    setHasForbiddenKeywords(
      /\bthrow\b/.test(lower) || /\braise\b/.test(lower)
    );
  }, [code]);

  useEffect(() => {
    const handleFontLoad = () => {
      if (monacoRef.current) {
        monacoRef.current.editor.remeasureFonts();
        editorRef.current?.layout();
      }
    };

    if (document.fonts?.ready) {
      document.fonts.ready.then(handleFontLoad);
      document.fonts.addEventListener?.("loadingdone", handleFontLoad);
    }

    return () => {
      document.fonts?.removeEventListener?.("loadingdone", handleFontLoad);
    };
  }, []);

  const editorOptions = useMemo(
    () => ({
      fontSize: 14,
      fontFamily: "'JetBrains Mono', Consolas, 'Courier New', monospace",
      fontLigatures: false,
      automaticLayout: true,
      minimap: { enabled: false },
      padding: { top: 12, bottom: 12 },
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      tabSize: 4,
    }),
    []
  );

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    monaco.editor.remeasureFonts();
    document.fonts?.ready.then(() => {
      monaco.editor.remeasureFonts();
      editor.layout();
    });
  };

  const handleLanguageChange = (e) => {
    const newLang = e.target.value;
    if (onLanguageChange) {
      onLanguageChange(newLang);
      return;
    }
    setLanguage(newLang);
    if (fiascode === false) {
      setCode(LANGUAGE_BOILERPLATES[newLang] || "");
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(OGcode || code || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleReset = () => {
    if (onResetCode) {
      onResetCode();
      return;
    }
    if (fiascode && OGcode) {
      setCode(OGcode);
    } else {
      setCode(LANGUAGE_BOILERPLATES[language] || "");
    }
  };

  const isDisabled = isSubmitDisabled || hasForbiddenKeywords;
  const busy = isRunning || isSubmitting;
  const similarityOk = !isSubmitDisabled;

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Editor Toolbar */}
      <div className="h-11 shrink-0 px-3 border-b border-zinc-800 bg-zinc-900/80 flex items-center justify-between gap-2">
        {/* Left: Language + Utilities */}
        <div className="flex items-center gap-2">
          <select
            value={language}
            onChange={handleLanguageChange}
            aria-label="Select programming language"
            className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-medium text-zinc-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="py">Python</option>
            <option value="java">Java</option>
            <option value="cpp">C++</option>
          </select>

          <button
            type="button"
            onClick={handleReset}
            title="Reset editor to initial code"
            className="px-2.5 py-1 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition cursor-pointer"
          >
            Reset
          </button>

          {fiascode !== false && OGcode && (
            <button
              type="button"
              onClick={handleCopy}
              title="Copy original base code"
              className="hidden sm:inline-flex px-2.5 py-1 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition cursor-pointer"
            >
              {copied ? "Copied!" : "Copy Base"}
            </button>
          )}
        </div>

        {/* Right: Similarity Pill + Run & Submit */}
        <div className="flex items-center gap-2">
          <div
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono ${
              similarityOk
                ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                : "bg-rose-500/10 border-rose-500/25 text-rose-300"
            }`}
            title={`Code similarity to base code (minimum required: ${constraintLimit}%)`}
            aria-label="Similarity score"
          >
            <span>{similarityScore.toFixed(1)}%</span>
            <span className="text-zinc-500">/ {constraintLimit}%</span>
          </div>

          <button
            type="button"
            disabled={isDisabled || busy}
            onClick={runHandler}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-100 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label="Run code"
          >
            {isRunning && (
              <span className="h-3 w-3 rounded-full border-2 border-zinc-300 border-t-transparent animate-spin" />
            )}
            <span>{isRunning ? "Running" : "Run"}</span>
          </button>

          <button
            type="button"
            disabled={isDisabled || busy}
            onClick={submitHandler}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label="Submit code"
          >
            {isSubmitting && (
              <span className="h-3 w-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
            )}
            <span>{isSubmitting ? "Judging" : "Submit"}</span>
          </button>
        </div>
      </div>

      {/* Inline Constraint / Forbidden Keyword Notice */}
      {(hasForbiddenKeywords || isSubmitDisabled) && (
        <div
          className={`px-3 py-1.5 text-xs border-b flex items-center justify-between ${
            hasForbiddenKeywords
              ? "bg-amber-500/10 border-amber-500/25 text-amber-300"
              : "bg-rose-500/10 border-rose-500/25 text-rose-300"
          }`}
        >
          <span>
            {hasForbiddenKeywords
              ? "Forbidden keyword detected: remove 'throw' or 'raise' to run or submit."
              : `Similarity is ${similarityScore.toFixed(1)}% — must be at least ${constraintLimit}% to run or submit.`}
          </span>
        </div>
      )}

      {/* Monaco Editor */}
      <div className="flex-1 min-h-0 bg-[#1e1e1e]">
        <Editor
          height="100%"
          width="100%"
          language={language === "py" ? "python" : language}
          value={code}
          onChange={(val) => setCode(val ?? "")}
          onMount={handleEditorMount}
          theme="vs-dark"
          options={editorOptions}
          aria-label="Code editor"
        />
      </div>
    </div>
  );
}
