import { useState } from "react";
import Login from "./components/Login";
import UserView from "./components/UserView";
import { logoutPage } from "./api";
import "./App.css";

function App() {
  const [sessionId, setSessionId] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  function handleLoginSuccess(newSessionId, userId) {
    setSessionId(newSessionId);
    setCurrentUser(userId);
  }

  function handleAdminLogin() {
    setIsAdmin(true);
  }

  async function handleLogout() {
    if (sessionId) {
      try {
        await logoutPage(sessionId);
      } catch (err) {
        console.error("logout failed:", err);
      }
    }
    setSessionId(null);
    setCurrentUser(null);
    setIsAdmin(false);
  }

  if (!sessionId && !isAdmin) {
    return <Login onLogin={handleLoginSuccess} onAdminLogin={handleAdminLogin} />;
  }

  return (
    <UserView sessionId={sessionId} currentUser={currentUser} isAdmin={isAdmin} onLogout={handleLogout} />
  );
}

export default App;
