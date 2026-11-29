import { useEffect, useState, createContext, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { authFetch, getStoredToken, setStoredToken } from "./apiClient";

export const AuthContext = createContext<any>(null);

const BACKEND_IP = import.meta.env.VITE_BACKEND_IP;

export function AuthProvider({ children }) {
  const auth = useAuthHandler();
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

function toAuthUserShape(dbUser: any) {
  if (!dbUser) return null;
  return {
    sub: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    type: dbUser.type,
  };
}

export function useAuthHandler() {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [type, setType] = useState<"admin" | "user" | null>(null);
  const [dbUser, setDbUser] = useState<any>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const applyAuthenticatedUser = useCallback(
    (userDoc: any, shouldRedirect = false) => {
      setDbUser(userDoc);
      setType(userDoc.type);
      setError(null);

      if (shouldRedirect) {
        const url = new URL(window.location.href);
        const isAdminTestMode = url.searchParams.get("isAdminTest") === "true";
        if (userDoc.type === "admin" && !isAdminTestMode) {
          navigate("/admin");
        } else {
          navigate("/editor");
        }
      }
    },
    [navigate]
  );

  const refreshUser = useCallback(async () => {
    try {
      const res = await authFetch(`${BACKEND_IP}/api/auth/me`);
      if (!res.ok) {
        setStoredToken(null);
        setDbUser(null);
        setType(null);
        return null;
      }
      const data = await res.json();
      if (data.user) {
        setDbUser(data.user);
        setType(data.user.type);
        return data.user;
      }
      return null;
    } catch (err) {
      console.error("Failed to refresh user:", err);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      setIsLoading(true);
      try {
        const res = await authFetch(`${BACKEND_IP}/api/auth/me`);
        if (!active) return;

        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            const shouldRedirect = location.pathname === "/" || location.pathname === "/login";
            applyAuthenticatedUser(data.user, shouldRedirect);
          } else {
            setStoredToken(null);
            setDbUser(null);
            setType(null);
          }
        } else {
          if (getStoredToken()) {
            setStoredToken(null);
          }
          setDbUser(null);
          setType(null);
        }
      } catch (err: any) {
        if (!active) return;
        console.error("Session check error:", err);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, [applyAuthenticatedUser, location.pathname]);

  const login = async (email: string, password: string) => {
    setError(null);
    const res = await authFetch(`${BACKEND_IP}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || "Login failed");
      setError(err);
      throw err;
    }
    if (data.token) setStoredToken(data.token);
    applyAuthenticatedUser(data.user, true);
    return data.user;
  };

  const signup = async (name: string, email: string, password: string) => {
    setError(null);
    const res = await authFetch(`${BACKEND_IP}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || "Registration failed");
      setError(err);
      throw err;
    }
    if (data.token) setStoredToken(data.token);
    applyAuthenticatedUser(data.user, true);
    return data.user;
  };

  const logout = async () => {
    try {
      await authFetch(`${BACKEND_IP}/api/auth/logout`, { method: "POST" });
    } catch (err) {
      console.error("Backend logout failed", err);
    } finally {
      setStoredToken(null);
      setDbUser(null);
      setType(null);
      setError(null);
      navigate("/");
    }
  };

  return {
    isLoading,
    isAuthenticated: Boolean(dbUser),
    error,
    login,
    signup,
    logout,
    refreshUser,
    user: toAuthUserShape(dbUser),
    type,
    dbUser,
  };
}
