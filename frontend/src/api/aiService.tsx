import { authFetch } from "./apiClient";

const API_BASE = `${import.meta.env.VITE_BACKEND_IP}/api/ai`;

export async function fetchAiAssistanceEnabled() {
  const res = await authFetch(`${API_BASE}/enabled`);
  if (!res.ok) throw new Error("Failed to fetch AI assistance flag");
  const data = await res.json();
  return data.enabled === true;
}

export async function setAiAssistanceEnabled(enabled) {
  const res = await authFetch(`${API_BASE}/enabled`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) throw new Error("Failed to set AI assistance flag");
  const data = await res.json();
  return data.enabled === true;
}

export async function generateAIHint(problemDescription, codeBase) {
  const res = await authFetch(`${API_BASE}/generate-hint`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ problemDescription, codeBase }),
  });
  if (!res.ok) throw new Error("Failed to generate AI hint");
  const data = await res.json();
  return data.hint || "";
}
