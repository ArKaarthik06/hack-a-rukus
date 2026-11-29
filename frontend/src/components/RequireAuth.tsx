import React, { useContext } from "react";
import { AuthContext } from "../api/authuser";
import { Navigate } from "react-router-dom";

export function RequireAuth({ children, allowedTypes }) {
  const { isAuthenticated, isLoading, type } = useContext(AuthContext);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-200 flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-zinc-400">
          <span className="h-4 w-4 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
          <span>Loading workspace...</span>
        </div>
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/" replace />;
  if (allowedTypes.length > 0 && !allowedTypes.includes(type))
    return <Navigate to="/" replace />;
  return children;
}
