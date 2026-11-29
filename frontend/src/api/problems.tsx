import { authFetch } from "./apiClient";

const API_BASE = `${import.meta.env.VITE_BACKEND_IP}/api/problems`;

export function addProblem(problemData) {
  return authFetch(API_BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(problemData),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to add problem");
      return res.json();
    })
    .catch((err) => {
      console.error("Error adding problem:", err);
      throw err;
    });
}

export function readProblem(problemId) {
  return authFetch(`${API_BASE}/${problemId}`)
    .then((res) => {
      if (!res.ok) throw new Error("Problem not found");
      return res.json();
    })
    .catch((err) => {
      console.error("Error reading problem:", err);
    });
}

export function readProblems() {
  return authFetch(API_BASE)
    .then((res) => {
      if (!res.ok) throw new Error("Failed to fetch problems");
      return res.json();
    })
    .catch((err) => {
      console.error("Error fetching problems:", err);
    });
}

export function updateProblem(problemId, updatedData) {
  return authFetch(`${API_BASE}/${problemId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updatedData),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to update problem");
      return res.json();
    })
    .catch((err) => {
      console.error("Error updating problem:", err);
      throw err;
    });
}

export function deleteProblem(problemId) {
  return authFetch(`${API_BASE}/${problemId}`, {
    method: "DELETE",
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to delete problem");
      return res.json();
    })
    .catch((err) => {
      console.error("Error deleting problem:", err);
      throw err;
    });
}
