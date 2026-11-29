import { authFetch } from "./apiClient";

const API_BASE = `${import.meta.env.VITE_BACKEND_IP}/api/users`;

export function addUser(userData) {
  return authFetch(API_BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(userData),
  }).then((res) => {
    if (!res.ok) throw new Error("Failed to create user");
    return res.json();
  });
}

export function readUser(userId) {
  return authFetch(`${API_BASE}/${encodeURIComponent(userId)}`)
    .then((res) => {
      if (res.ok) return res.json();
      throw new Error("User not found");
    })
    .catch((err) => {
      console.error("Error reading user:", err);
    });
}

export function readUsers() {
  return authFetch(API_BASE).then((res) => {
    if (res.ok) return res.json();
    throw new Error("Failed to fetch users");
  });
}

export function updateUser(userId, updatedData) {
  return authFetch(`${API_BASE}/${encodeURIComponent(userId)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updatedData),
  })
    .then((res) => {
      if (res.ok) return res.json();
      throw new Error("Failed to update");
    })
    .catch((err) => {
      console.error("Error updating user:", err);
      throw err;
    });
}

export function deleteUser(userId) {
  return authFetch(`${API_BASE}/${encodeURIComponent(userId)}`, {
    method: "DELETE",
  })
    .then((res) => {
      if (res.ok) return res.json();
      throw new Error("Failed to delete");
    })
    .catch((err) => {
      console.error("Error deleting user:", err);
      throw err;
    });
}

export function updateUserContest(userId, contestId) {
  return authFetch(`${API_BASE}/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contest: contestId }),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to update user contest");
      return res.json();
    })
    .catch((err) => {
      console.error("Error updating user contest:", err);
      throw err;
    });
}
