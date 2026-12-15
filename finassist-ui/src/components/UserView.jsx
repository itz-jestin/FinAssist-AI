import { useState } from "react";
import ChatWindow from "./ChatWindow";
import TicketsPanel from "./TicketsPanel";
import AdminPanel from "./AdminPanel";
import Logo from "./Logo";
import { ChatIcon, TicketIcon, PlusIcon, LogoutIcon, ShieldIcon } from "./Icons";

const USERS = {
  user_a: { name: "User A", initial: "A", status: "Verified", tone: "green" },
  user_b: { name: "User B", initial: "B", status: "Not verified", tone: "amber" },
};

// App layout after sign-in: sidebar on the left, the chosen section on the right.
function UserView({ sessionId, currentUser, isAdmin, onLogout }) {
  const [activeTab, setActiveTab] = useState(isAdmin ? "tickets" : "chat");
  const [ticketRefreshKey, setTicketRefreshKey] = useState(0);
  const [chatKey, setChatKey] = useState(0);

  const user = USERS[currentUser];

  function newChat() {
    setChatKey((k) => k + 1);
    setActiveTab("chat");
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <Logo size={30} />
        </div>

        {!isAdmin && (
          <button type="button" className="new-chat" onClick={newChat}>
            <PlusIcon size={18} />
            <span>New chat</span>
          </button>
        )}

        <nav className="nav" aria-label="Sections">
          {!isAdmin && (
            <button
              type="button"
              className={activeTab === "chat" ? "nav-item nav-active" : "nav-item"}
              aria-current={activeTab === "chat" ? "page" : undefined}
              onClick={() => setActiveTab("chat")}
            >
              <ChatIcon size={19} />
              <span>Assistant</span>
            </button>
          )}
          <button
            type="button"
            className={activeTab === "tickets" ? "nav-item nav-active" : "nav-item"}
            aria-current={activeTab === "tickets" ? "page" : undefined}
            onClick={() => setActiveTab("tickets")}
          >
            <TicketIcon size={19} />
            <span>{isAdmin ? "All tickets" : "Tickets"}</span>
          </button>
        </nav>

        <div className="sidebar-spacer" />

        <div className="user-card">
          {isAdmin ? (
            <span className="avatar avatar-blue">
              <ShieldIcon size={18} />
            </span>
          ) : (
            <span className={`avatar avatar-${user?.tone || "green"}`}>{user?.initial || "?"}</span>
          )}
          <span className="user-card-text">
            <span className="user-card-name">{isAdmin ? "Admin" : user?.name || currentUser}</span>
            <span className={`user-card-status tone-${isAdmin ? "blue" : user?.tone || "green"}`}>
              {isAdmin ? "Support team" : user?.status}
            </span>
          </span>
          <button type="button" className="icon-btn" aria-label="Log out" onClick={onLogout}>
            <LogoutIcon size={18} />
          </button>
        </div>
      </aside>

      <main className="main">
        {isAdmin ? (
          <AdminPanel />
        ) : activeTab === "chat" ? (
          <ChatWindow
            key={chatKey}
            sessionId={sessionId}
            currentUser={currentUser}
            onMessageSent={() => setTicketRefreshKey((k) => k + 1)}
          />
        ) : (
          <TicketsPanel mode="user" currentUser={currentUser} refreshKey={ticketRefreshKey} />
        )}
      </main>
    </div>
  );
}

export default UserView;
