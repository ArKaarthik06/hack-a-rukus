import React, { useEffect, useState, useContext, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { readUser } from "../api/users";
import { readProblem } from "../api/problems";
import { readContests } from "../api/contests";
import { AuthContext } from "../api/authuser";
import HeaderControls from "../components/HeaderControls";
import ProblemSelector from "../components/ProblemSelector";
import ProblemDetails from "../components/ProblemDetails";
import OutputConsole from "../components/OutputConsole";
import InputBox from "../components/InputBox";
import EditorPanel from "../components/EditorPanel";
import LeaderboardPage from "./Leaderboard";
import ContestRegisterPage from "./ContestPage";
import SubmissionsPage from "./SubmissionsPage";
import { submitCode, runCode } from "../api/compiler";
import { useContestSession } from "../api/CreateSessionContext";
import {
  fetchAiAssistanceEnabled,
  generateAIHint,
} from "../api/aiService";

// Dice Coefficient utility
function diceCoefficient(str1: string, str2: string): number {
  if (!str1.length || !str2.length) return 0;
  const bigrams = (s: string): Map<string, number> => {
    const map = new Map<string, number>();
    for (let i = 0; i < s.length - 1; i++) {
      const bg = s.substring(i, i + 2).toLowerCase();
      map.set(bg, (map.get(bg) ?? 0) + 1);
    }
    return map;
  };
  const sumValues = (map: Map<string, number>): number => {
    let sum = 0;
    for (const count of map.values()) sum += count;
    return sum;
  };
  const map1 = bigrams(str1);
  const map2 = bigrams(str2);
  let intersection = 0;
  for (const [bg, count] of map1.entries()) {
    if (map2.has(bg)) intersection += Math.min(count, map2.get(bg)!);
  }
  const total = sumValues(map1) + sumValues(map2);
  if (total === 0) return 0;
  return (2 * intersection) / total;
}

const LANGUAGE_BOILERPLATES: Record<string, string> = {
  py: "# Write your Python code here\n",
  java: `public class Main {\n  public static void main(String[] args) {\n    // Write your Java code here\n  }\n}\n`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n  // Write your C++ code here\n  return 0;\n}\n`,
};

interface TestcaseItem {
  input: string;
  output: string;
}

interface ProblemItem {
  id: string;
  title: string;
  description: string;
  score: number;
  codeBase?: string;
  boilerplates?: {
    py?: string;
    cpp?: string;
    java?: string;
  };
  constraintLimit?: number;
  testcases?: TestcaseItem[];
}

function getStarterCode(prob: ProblemItem | null | undefined, lang: string): string {
  const normalized = lang.toLowerCase();
  const key = (normalized === "python" ? "py" : normalized === "c++" ? "cpp" : normalized) as
    | "py"
    | "cpp"
    | "java";
  const bp = prob?.boilerplates?.[key];
  if (bp && bp.trim() !== "") return bp;
  if (key === "py" && prob?.codeBase && prob.codeBase.trim() !== "") return prob.codeBase;
  return LANGUAGE_BOILERPLATES[key] || "";
}

interface ContestItem {
  id: string;
  _id?: string;
  name?: string;
  start?: string;
  end?: string;
  problems: string[];
}

export default function CodeEditorPage() {
  const navigate = useNavigate();
  const [fiascode, setFiascode] = useState<boolean>(true);
  const auth = useContext(AuthContext);
  const { user, logout } = auth;
  const userId = user?.sub || "";
  const userName = user?.name || "";

  const [problems, setProblems] = useState<ProblemItem[]>([]);
  const [contests, setContests] = useState<ContestItem[]>([]);
  const [userContestId, setUserContestId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [code, setCode] = useState<string>("");
  const [OGcode, setOGCode] = useState<string>("");
  const [language, setLanguage] = useState<string>("py");
  const [output, setOutput] = useState<string>("");
  const [outputStatus, setOutputStatus] = useState<"idle" | "success" | "error">("idle");
  const [input, setInput] = useState<string>("");

  const [similarityScore, setSimilarityScore] = useState<number>(0);
  const [isSubmitDisabled, setIsSubmitDisabled] = useState<boolean>(true);

  const [showLeaderboard, setShowLeaderboard] = useState<boolean>(false);
  const [showContestRegister, setShowContestRegister] = useState<boolean>(false);
  const [showSubmissions, setSubmissions] = useState(false);

  const [codeInitialized, setCodeInitialized] = useState<boolean>(false);
  const [adminTestMode, setAdminTestMode] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  // New clean workspace UI state
  const [leftTab, setLeftTab] = useState<"problem" | "hint">("problem");
  const [consoleTab, setConsoleTab] = useState<"input" | "output">("output");
  const [consoleCollapsed, setConsoleCollapsed] = useState<boolean>(false);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const executionLockRef = useRef<boolean>(false);
  const draftsRef = useRef<Record<string, string>>({});
  const lastSubmittedRef = useRef<{
    key: string;
    output: string;
    status: "success" | "error";
    expiresAt: number;
  } | null>(null);

  // AI Assistance hooks
  const [aiEnabled, setAiEnabled] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiHint, setAiHint] = useState("");

  useEffect(() => {
    setIsAdmin(auth?.type === "admin");
  }, [auth?.type]);

  const { timeLeft } = useContestSession();

  const formatTime = (): string => {
    if (timeLeft === null) return "";
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const enabled = await fetchAiAssistanceEnabled();
        setAiEnabled(enabled);
      } catch (e) {
        setAiEnabled(false);
        console.error("Failed to fetch AI assistance toggle", e);
      }
    })();
  }, [userId]);

  useEffect(() => {
    if (!userId) return;

    async function fetchAllData() {
      try {
        const [userData, contestData] = await Promise.all([
          readUser(userId),
          readContests(),
        ]);

        setUserContestId(userData?.contest || null);

        const normalizedContests = (contestData || []).map((c: ContestItem) => ({
          ...c,
          problems: c.problems || [],
          id: c.id || c._id || "",
        }));

        setContests(normalizedContests);
        setCodeInitialized(false);
      } catch (error) {
        console.error("Error fetching data", error);
      }
    }

    fetchAllData();
  }, [userId]);

  useEffect(() => {
    if (contests.length === 0) return;

    async function fetchFilteredProblems() {
      try {
        const currentContest = contests.find((c) => c.id === userContestId);
        const allContestProblemIds = new Set<string>(
          contests.flatMap((c) => c.problems || [])
        );

        let problemIdsToFetch: string[] = [];

        const isContestLive =
          currentContest && currentContest.start && currentContest.end
            ? (() => {
                const now = new Date();
                return now >= new Date(currentContest.start) && now <= new Date(currentContest.end);
              })()
            : false;

        if (!isAdmin) {
          problemIdsToFetch =
            userContestId && isContestLive
              ? currentContest?.problems || []
              : Array.from(allContestProblemIds);
        } else if (adminTestMode) {
          problemIdsToFetch = Array.from(allContestProblemIds);
        } else {
          problemIdsToFetch =
            userContestId && isContestLive
              ? currentContest?.problems || []
              : Array.from(allContestProblemIds);
        }

        const fetchedProblems = await Promise.all(
          problemIdsToFetch.map(async (problemId) => {
            try {
              return await readProblem(problemId);
            } catch (error) {
              console.error(`Failed to fetch problem ${problemId}:`, error);
              return null;
            }
          })
        );

        setProblems(fetchedProblems.filter((p) => p != null));
      } catch (error) {
        console.error("Error fetching filtered problems", error);
      }
    }

    fetchFilteredProblems();
  }, [contests, userContestId, isAdmin, adminTestMode]);

  const currentContest = contests.find((c) => c.id === userContestId);
  const filteredProblems = problems;

  // Code/selection init
  useEffect(() => {
    if (codeInitialized) return;
    if (filteredProblems.length === 0) {
      setSelectedIndex(null);
      setOGCode("");
      setCode("");
      setSimilarityScore(0);
      setIsSubmitDisabled(true);
      setInput("");
      setOutput("");
      setOutputStatus("idle");
      setAiHint("");
      setFiascode(false);
      return;
    } else {
      const firstProb = filteredProblems[0];
      const firstProblemCode = getStarterCode(firstProb, "py");
      setSelectedIndex(0);
      setOGCode(firstProblemCode);
      setCode(firstProblemCode);
      setSimilarityScore(100);
      setIsSubmitDisabled(false);
      setLanguage("py");
      setInput("");
      setOutput("");
      setOutputStatus("idle");
      setCodeInitialized(true);
      setAiHint("");
      setFiascode(firstProblemCode.trim() !== "");
      if (isAdmin) {
        setFiascode(true);
      }
    }
  }, [filteredProblems, codeInitialized, isAdmin]);

  // Similarity / submit enabled logic
  useEffect(() => {
    if (selectedIndex === null || !filteredProblems[selectedIndex]) {
      setSimilarityScore(0);
      setIsSubmitDisabled(true);
      return;
    }
    const prob = filteredProblems[selectedIndex];
    const baseForLang = getStarterCode(prob, language);
    const similarity = diceCoefficient(baseForLang, code);
    const scorePercent = similarity * 100;

    setSimilarityScore(scorePercent);
    setIsSubmitDisabled(scorePercent < (prob.constraintLimit || 0));
  }, [code, language, selectedIndex, filteredProblems]);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const isAdminTest = urlParams.get("isAdminTest") === "true";
    setAdminTestMode(Boolean(isAdmin && isAdminTest));
  }, [isAdmin, problems]);

  const handleSelectProblem = (index: number) => {
    const selProb = filteredProblems[index];
    if (!selProb) return;
    if (selectedIndex !== null && filteredProblems[selectedIndex]) {
      draftsRef.current[`${filteredProblems[selectedIndex].id}:${language}`] = code;
    }
    const starter = getStarterCode(selProb, language);
    const savedDraft = draftsRef.current[`${selProb.id}:${language}`];
    const useFiascode = isAdmin || starter !== "";
    const initialCode = savedDraft !== undefined ? savedDraft : starter;

    setSelectedIndex(index);
    setOGCode(starter);
    setFiascode(useFiascode);
    setCode(initialCode);
    setInput("");
    setOutput("");
    setOutputStatus("idle");
    setAiHint("");
    setLeftTab("problem");
    setSimilarityScore(100);
    setIsSubmitDisabled(false);
    setSidebarOpen(false);
  };

  const handleLanguageChange = (newLang: string) => {
    if (selectedIndex !== null && filteredProblems[selectedIndex]) {
      const prob = filteredProblems[selectedIndex];
      draftsRef.current[`${prob.id}:${language}`] = code;
      const starter = getStarterCode(prob, newLang);
      const savedDraft = draftsRef.current[`${prob.id}:${newLang}`];
      setOGCode(starter);
      setCode(savedDraft !== undefined ? savedDraft : starter);
    } else {
      setCode(LANGUAGE_BOILERPLATES[newLang] || "");
    }
    setLanguage(newLang);
  };

  const handleResetCode = () => {
    if (selectedIndex !== null && filteredProblems[selectedIndex]) {
      const prob = filteredProblems[selectedIndex];
      const starter = getStarterCode(prob, language);
      delete draftsRef.current[`${prob.id}:${language}`];
      setOGCode(starter);
      setCode(starter);
    } else {
      setCode(LANGUAGE_BOILERPLATES[language] || "");
    }
  };

  const normalizeCodeForSubmit = (source: string): string =>
    source
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => line.replace(/[ \t]+$/g, ""))
      .filter((line) => line.length > 0)
      .join("\n");

  // Submit handler
  const handleSubmit = async () => {
    if (selectedIndex === null || executionLockRef.current) return;
    if (/\braise\b/i.test(code) || /\bthrow\b/i.test(code)) {
      setOutput("Submission not allowed: code must not contain 'raise' or 'throw' keywords.");
      setOutputStatus("error");
      setConsoleTab("output");
      setConsoleCollapsed(false);
      return;
    }

    const prob = filteredProblems[selectedIndex];
    const langMap: Record<string, string> = { py: "py", python: "py", java: "java", cpp: "cpp", "c++": "cpp" };
    const lang = langMap[language.toLowerCase()] || "py";
    const normalizedCode = normalizeCodeForSubmit(code);
    const submitKey = `${prob.id}|${userContestId || ""}|${lang}|${normalizedCode}`;

    const cachedSubmit = lastSubmittedRef.current;
    if (cachedSubmit && cachedSubmit.key === submitKey && Date.now() < cachedSubmit.expiresAt) {
      setOutput(cachedSubmit.output);
      setOutputStatus(cachedSubmit.status);
      setConsoleTab("output");
      setConsoleCollapsed(false);
      return;
    }

    executionLockRef.current = true;
    setIsSubmitting(true);
    setConsoleTab("output");
    setConsoleCollapsed(false);
    try {
      const response = await submitCode(lang, code, prob.id, userId, userContestId, userName, input);
      const baseMsg = response.output || response.error || "Unknown error";
      const nextOutput = response.detail ? `${baseMsg}\n\n${response.detail}` : baseMsg;
      const nextStatus: "success" | "error" = response.success ? "success" : "error";
      lastSubmittedRef.current = {
        key: submitKey,
        output: nextOutput,
        status: nextStatus,
        expiresAt: Date.now() + 10 * 60 * 1000,
      };
      setOutput(nextOutput);
      setOutputStatus(nextStatus);
    } catch (error: unknown) {
      setOutput(error instanceof Error ? error.message : "Submission failed.");
      setOutputStatus("error");
    } finally {
      executionLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  // Run handler
  const handleRun = async () => {
    if (selectedIndex === null || executionLockRef.current) return;
    const prob = filteredProblems[selectedIndex];
    const langMap: Record<string, string> = { py: "py", python: "py", java: "java", cpp: "cpp", "c++": "cpp" };
    const lang = langMap[language.toLowerCase()] || "py";
    const runInput = input.trim() !== "" ? input : (prob.testcases?.[0]?.input || "");

    executionLockRef.current = true;
    setIsRunning(true);
    setConsoleTab("output");
    setConsoleCollapsed(false);
    try {
      const response = await runCode(lang, code, runInput, prob.id);
      const baseMsg = response.output ?? response.error ?? "Unknown error";
      setOutput(response.detail ? `${baseMsg}\n\n${response.detail}` : baseMsg);
      setOutputStatus(response.success ? "success" : "error");
    } catch (error: unknown) {
      setOutput(error instanceof Error ? error.message : "Run failed");
      setOutputStatus("error");
    } finally {
      executionLockRef.current = false;
      setIsRunning(false);
    }
  };

  // AI Hint handler
  async function handleGenerateAIHint() {
    if (selectedIndex === null) return;
    const prob = filteredProblems[selectedIndex];
    setAiLoading(true);
    setAiHint("");
    try {
      const hint = await generateAIHint(prob.description || "", prob.codeBase || "");
      setAiHint(hint);
    } catch (e) {
      setAiHint("Failed to generate hint.");
      console.error(e);
    } finally {
      setAiLoading(false);
    }
  }

  if (showLeaderboard) {
    return (
      <LeaderboardPage
        contestId={userContestId || ""}
        contests={contests}
        onBack={() => setShowLeaderboard(false)}
      />
    );
  }
  if (showContestRegister) {
    return <ContestRegisterPage onBack={() => setShowContestRegister(false)} />;
  }
  if (showSubmissions) {
    return (
      <SubmissionsPage
        userId={userId}
        problems={problems}
        onBack={() => setSubmissions(false)}
      />
    );
  }

  const activeProblem = selectedIndex !== null ? filteredProblems[selectedIndex] : null;

  return (
    <div className="flex flex-col h-screen bg-zinc-950 text-zinc-100 overflow-hidden">
      {/* Top Bar */}
      <HeaderControls
        problems={filteredProblems}
        selectedIndex={selectedIndex}
        contestName={currentContest?.name}
        isAdmin={isAdmin}
        adminTestMode={adminTestMode}
        timeLeftFormatted={formatTime()}
        setShowLeaderboard={setShowLeaderboard}
        setShowContestRegister={setShowContestRegister}
        setSubmissions={setSubmissions}
        setSidebarOpen={setSidebarOpen}
        onGoAdmin={() => navigate("/admin")}
        onLogout={logout}
      />

      {/* Problem Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-[1px] z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Problem Drawer */}
      <aside
        className={`fixed top-0 left-0 z-50 h-full bg-zinc-900 border-r border-zinc-800 shadow-2xl flex flex-col transform transition-transform duration-200 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } w-[82%] sm:w-[340px]`}
      >
        <div className="flex items-center justify-between px-4 h-13 border-b border-zinc-800">
          <h2 className="text-sm font-semibold text-white">
            Problems ({filteredProblems.length})
          </h2>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close Problem List"
            className="h-7 w-7 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        <ProblemSelector
          problems={filteredProblems}
          selectedIndex={selectedIndex}
          onSelectProblem={handleSelectProblem}
        />
      </aside>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Pane: Problem & AI Hint */}
        <section className="lg:col-span-5 flex flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-zinc-800 bg-zinc-950">
          {/* Left Pane Tabs */}
          <div className="h-11 shrink-0 px-3 border-b border-zinc-800 bg-zinc-900/50 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setLeftTab("problem")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                leftTab === "problem"
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Description
            </button>

            {aiEnabled && (
              <button
                type="button"
                onClick={() => setLeftTab("hint")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  leftTab === "hint"
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <span>AI Hint</span>
                {aiHint && <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />}
              </button>
            )}
          </div>

          {/* Left Pane Content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5">
            {leftTab === "problem" ? (
              <ProblemDetails
                problem={activeProblem}
                onUseSampleInput={(sampleIn) => {
                  setInput(sampleIn);
                  setConsoleTab("input");
                  setConsoleCollapsed(false);
                }}
              />
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Standardized AI Hint</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Same canonical hint for all participants on this problem.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateAIHint}
                    disabled={aiLoading || !activeProblem}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {aiLoading && (
                      <span className="h-3 w-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    )}
                    <span>{aiLoading ? "Generating..." : aiHint ? "Refresh Hint" : "Get Hint"}</span>
                  </button>
                </div>

                {aiHint ? (
                  <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-4 text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap">
                    {aiHint}
                  </div>
                ) : (
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-xs text-zinc-500">
                    Click <span className="text-zinc-300 font-medium">Get Hint</span> for a concise nudge without spoiling the full solution.
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right Pane: Code Editor + Bottom Console */}
        <section className="lg:col-span-7 flex flex-col min-h-0 bg-zinc-950">
          {/* Code Editor */}
          <div className="flex-1 min-h-0 flex flex-col">
            <EditorPanel
              code={code}
              setCode={setCode}
              OGcode={OGcode}
              fiascode={fiascode}
              language={language}
              setLanguage={setLanguage}
              onLanguageChange={handleLanguageChange}
              onResetCode={handleResetCode}
              similarityScore={similarityScore}
              constraintLimit={activeProblem?.constraintLimit || 0}
              isSubmitDisabled={isSubmitDisabled}
              isRunning={isRunning}
              isSubmitting={isSubmitting}
              runHandler={handleRun}
              submitHandler={handleSubmit}
            />
          </div>

          {/* Bottom Console (Input / Output Tabs) */}
          <div
            className={`shrink-0 border-t border-zinc-800 bg-zinc-900/60 flex flex-col ${
              consoleCollapsed ? "h-10" : "h-48 sm:h-56"
            }`}
          >
            <div className="h-10 shrink-0 px-3 flex items-center justify-between border-b border-zinc-800/80">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setConsoleTab("output");
                    setConsoleCollapsed(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                    consoleTab === "output" && !consoleCollapsed
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <span>Output</span>
                  {outputStatus !== "idle" && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        outputStatus === "success" ? "bg-emerald-400" : "bg-rose-400"
                      }`}
                    />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setConsoleTab("input");
                    setConsoleCollapsed(false);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                    consoleTab === "input" && !consoleCollapsed
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Custom Input
                </button>
              </div>

              <button
                type="button"
                onClick={() => setConsoleCollapsed((prev) => !prev)}
                className="text-xs text-zinc-400 hover:text-zinc-200 px-2 py-1 rounded cursor-pointer"
              >
                {consoleCollapsed ? "Expand ▲" : "Minimize ▼"}
              </button>
            </div>

            {!consoleCollapsed && (
              <div className="flex-1 min-h-0 p-2.5">
                {consoleTab === "input" ? (
                  <InputBox input={input} setInput={setInput} />
                ) : (
                  <OutputConsole output={output} status={outputStatus} />
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
