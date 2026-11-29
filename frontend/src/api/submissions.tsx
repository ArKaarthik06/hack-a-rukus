import { authFetch } from "./apiClient";

const API_BASE = `${import.meta.env.VITE_BACKEND_IP}/api/submissions`;

export function addSubmission(submissionData) {
  return authFetch(API_BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(submissionData),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to submit solution");
      return res.json();
    })
    .catch((err) => {
      console.error("Error adding submission:", err);
    });
}

export function readSubmission(submissionId) {
  return authFetch(`${API_BASE}/${submissionId}`)
    .then((res) => {
      if (!res.ok) throw new Error("Submission not found");
      return res.json();
    })
    .catch((err) => {
      console.error("Error reading submission:", err);
    });
}

export function readSubmissions() {
  return authFetch(API_BASE)
    .then(async (res) => {
      if (!res.ok) throw new Error("Failed to fetch submissions");
      return await res.json();
    })
    .catch((err) => {
      console.error("Error fetching submissions:", err);
    });
}

export function updateSubmission(submissionId, updatedData) {
  return authFetch(`${API_BASE}/${submissionId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updatedData),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to update submission");
      return res.json();
    })
    .catch((err) => {
      console.error("Error updating submission:", err);
    });
}

export function deleteSubmission(submissionId) {
  return authFetch(`${API_BASE}/${submissionId}`, {
    method: "DELETE",
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to delete submission");
      return res.json();
    })
    .catch((err) => {
      console.error("Error deleting submission:", err);
    });
}
