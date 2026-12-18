const API_BASE =
  import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? "" : "http://127.0.0.1:8000");
export const WS_BASE =
  import.meta.env.VITE_WS_BASE_URL ||
  (import.meta.env.DEV
    ? `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}`
    : "ws://127.0.0.1:8000");

export function getToken() {
  const tabToken = sessionStorage.getItem("facesense_token");
  if (tabToken) return tabToken;

  const legacyToken = localStorage.getItem("facesense_token");
  if (legacyToken) {
    const legacyUser = localStorage.getItem("facesense_user");
    sessionStorage.setItem("facesense_token", legacyToken);
    if (legacyUser) sessionStorage.setItem("facesense_user", legacyUser);
  }
  return legacyToken || "";
}

export function setAuthSession(token, user) {
  sessionStorage.setItem("facesense_token", token);
  sessionStorage.setItem("facesense_user", JSON.stringify(user));
  localStorage.removeItem("facesense_token");
  localStorage.removeItem("facesense_user");
}

export function clearAuthSession() {
  sessionStorage.removeItem("facesense_token");
  sessionStorage.removeItem("facesense_user");
  localStorage.removeItem("facesense_token");
  localStorage.removeItem("facesense_user");
}

export function getStoredUser() {
  try {
    let raw = sessionStorage.getItem("facesense_user");
    if (!raw) {
      const legacyToken = localStorage.getItem("facesense_token");
      const legacyUser = localStorage.getItem("facesense_user");
      if (legacyToken) {
        sessionStorage.setItem("facesense_token", legacyToken);
        if (legacyUser) {
          sessionStorage.setItem("facesense_user", legacyUser);
          raw = legacyUser;
        }
      }
    }
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function apiRequest(path, { method = "GET", body = null, isForm = false } = {}) {
  const token = getToken();
  const headers = {};

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!isForm && body !== null) {
    headers["Content-Type"] = "application/json";
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === null ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new Error(
      "Cannot connect to backend server at http://127.0.0.1:8000. Ensure FastAPI is running."
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) {
      clearAuthSession();
    }
    const detail = Array.isArray(data.detail)
      ? data.detail.map((d) => d.msg).join(", ")
      : data.detail;
    throw new Error(detail || `Request failed with status ${res.status}`);
  }
  return data;
}