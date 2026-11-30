import { authFetch } from "./apiClient";

const COMPILER_API_BASE = `${import.meta.env.VITE_BACKEND_IP}/api/compiler`;

async function parseErrorResponse(res: Response, fallbackPrefix: string) {
  const errBody = await res.json().catch(() => ({}));
  const base = errBody.error || `${fallbackPrefix} (HTTP ${res.status})`;
  const message = errBody.detail ? `${base}\n\n${errBody.detail}` : base;
  const err = new Error(message) as Error & { status?: number; duplicate?: boolean };
  err.status = res.status;
  err.duplicate = Boolean(errBody.duplicate);
  return err;
}

// Submit code for evaluation (submission)
export async function submitCode(
  lang: string,
  code: string,
  problemId: string,
  userId: string,
  contestId: string | null,
  userName: string,
  input = ""
) {
  const res = await authFetch(`${COMPILER_API_BASE}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lang, code, problemId, userId, contestId, userName, input }),
  });
  if (!res.ok) {
    throw await parseErrorResponse(res, "Submission failed");
  }
  return res.json();
}

// Run code without submission (for instant feedback or code execution)
export async function runCode(lang: string, code: string, input = "", problemId?: string) {
  const res = await authFetch(`${COMPILER_API_BASE}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lang, code, input, problemId }),
  });
  if (!res.ok) {
    throw await parseErrorResponse(res, "Execution failed");
  }
  return res.json();
}
