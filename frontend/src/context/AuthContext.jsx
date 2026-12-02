import { createContext, useContext, useState } from "react";

const AuthContext = createContext(null);

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem("queueless_user"));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser);

  function login({ token, user }) {
    localStorage.setItem("queueless_token", token);
    localStorage.setItem("queueless_user", JSON.stringify(user));
    setUser(user);
  }

  function logout() {
    localStorage.removeItem("queueless_token");
    localStorage.removeItem("queueless_user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}