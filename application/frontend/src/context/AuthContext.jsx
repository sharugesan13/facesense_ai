import { createContext, useContext, useEffect, useState } from "react";
import {
  apiRequest,
  clearAuthSession,
  getStoredUser,
  getToken,
  setAuthSession,
} from "../lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest("/api/auth/me")
      .then((res) => {
        if (res.user) {
          setUser(res.user);
          setAuthSession(token, res.user);
        }
      })
      .catch(() => {
        clearAuthSession();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const res = await apiRequest("/api/auth/login", {
      method: "POST",
      body: { email, password },
    });
    setAuthSession(res.access_token, res.user);
    setUser(res.user);
    return res;
  }

  async function registerStudent(payload) {
    const res = await apiRequest("/api/auth/register/student", {
      method: "POST",
      body: payload,
    });
    setAuthSession(res.access_token, res.user);
    setUser(res.user);
    return res;
  }

  async function registerLecturer(payload) {
    const res = await apiRequest("/api/auth/register/lecturer", {
      method: "POST",
      body: payload,
    });
    setAuthSession(res.access_token, res.user);
    setUser(res.user);
    return res;
  }

  function logout() {
    clearAuthSession();
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, setUser, loading, login, registerStudent, registerLecturer, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}