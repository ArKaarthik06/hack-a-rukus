import { authFetch } from "./apiClient";

const CONTEST_API_BASE = `${import.meta.env.VITE_BACKEND_IP}/api/contests`;

export function addContest(contestData) {
  return authFetch(CONTEST_API_BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(contestData),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to add contest");
      return res.json();
    })
    .catch((err) => {
      console.error("Error adding contest:", err);
      throw err;
    });
}

export function readContests() {
  return authFetch(CONTEST_API_BASE)
    .then((res) => {
      if (!res.ok) throw new Error("Failed to fetch contests");
      return res.json();
    })
    .catch((err) => {
      console.error("Error fetching contests:", err);
      throw err;
    });
}

export function readContest(contestId) {
  return authFetch(`${CONTEST_API_BASE}/${contestId}`)
    .then((res) => {
      if (!res.ok) throw new Error("Contest not found");
      return res.json();
    })
    .catch((err) => {
      console.error("Error reading contest:", err);
      throw err;
    });
}

export function updateContest(contestId, updatedData) {
  return authFetch(`${CONTEST_API_BASE}/${contestId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updatedData),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to update contest");
      return res.json();
    })
    .catch((err) => {
      console.error("Error updating contest:", err);
      throw err;
    });
}

export function deleteContest(contestId) {
  return authFetch(`${CONTEST_API_BASE}/${contestId}`, {
    method: "DELETE",
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to delete contest");
      return res.json();
    })
    .catch((err) => {
      console.error("Error deleting contest:", err);
      throw err;
    });
}

export function registerUser(contestId, userId) {
  return authFetch(`${CONTEST_API_BASE}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contestId, userId }),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to register user for contest");
      return res.json();
    })
    .catch((err) => {
      console.error("Error registering user for contest:", err);
      throw err;
    });
}

export function unregisterUserFromContest(contestId, userId) {
  return authFetch(`${CONTEST_API_BASE}/unregister`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contestId, userId }),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to unregister user from contest");
      return res.json();
    })
    .catch((err) => {
      console.error("Error unregistering user from contest:", err);
      throw err;
    });
}

export async function addProblemToContest(contestId, problemId) {
  try {
    const res = await authFetch(`${CONTEST_API_BASE}/addProblem`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contestId, problemId }),
    });
    if (!res.ok) throw new Error("Failed to add problem to contest");
    return await res.json();
  } catch (err) {
    console.error("Error adding problem to contest:", err);
    throw err;
  }
}

export function validateContestPassword(contestId, password) {
  return authFetch(`${CONTEST_API_BASE}/validate-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contestId, password }),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Password validation failed");
      return res.json();
    })
    .catch((err) => {
      console.error("Error validating contest password:", err);
      throw err;
    });
}
