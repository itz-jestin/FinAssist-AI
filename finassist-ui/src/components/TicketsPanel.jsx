import { useEffect, useMemo, useState } from "react";
import { getTickets, updateTicketStatus } from "../api";
import { StatusBadge, StatusTabs, Conversation, formatDate, prettyReason, ticketTitle } from "./ticketUtils";
import { RefreshIcon, SearchIcon, XIcon } from "./Icons";

// Admin-only form to change a ticket's status and notes
function TicketEditor({ ticket, onSaved }) {
  const [status, setStatus] = useState(ticket.status);
  const [notes, setNotes] = useState(ticket.resolution_notes || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  // Reset the form when another ticket is opened
  useEffect(() => {
    setStatus(ticket.status);
    setNotes(ticket.resolution_notes || "");
    setError(null);
    setSaved(false);
  }, [ticket.ticket_id]);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await updateTicketStatus(ticket.ticket_id, status, notes);
      onSaved(updated);
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="editor">
      <label className="field-label" htmlFor="ticket-status">Status</label>
      <select id="ticket-status" className="field" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="pending">Pending</option>
        <option value="in_progress">In progress</option>
        <option value="resolved">Resolved</option>
      </select>

      <label className="field-label" htmlFor="ticket-notes">Resolution notes</label>
      <textarea
        id="ticket-notes"
        className="field"
        rows={3}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="What was done for this customer?"
      />

      {error && <p className="error-text">{error}</p>}
      {saved && !error && <p className="success-text">Saved.</p>}

      <button type="button" className="btn-primary" onClick={handleSave} disabled={saving}>
        {saving ? "Saving…" : "Save changes"}
      </button>
    </div>
  );
}

function TicketDetail({ ticket, isAdmin, onClose, onSaved }) {
  return (
    <aside className="ticket-detail" aria-label="Ticket details">
      <div className="detail-top">
        <span className="mono">{ticket.ticket_id}</span>
        <div className="detail-top-right">
          <StatusBadge status={ticket.status} />
          <button type="button" className="icon-btn" aria-label="Close details" onClick={onClose}>
            <XIcon size={16} />
          </button>
        </div>
      </div>

      <div>
        <h2 className="detail-title">{ticketTitle(ticket)}</h2>
        <p className="muted small">
          {isAdmin && <>{ticket.user_id} · </>}
          {ticket.priority ? `${prettyReason(ticket.priority)} priority · ` : ""}
          {formatDate(ticket.created_at, true)}
        </p>
      </div>

      {prettyReason(ticket.reason).length > 60 && <p className="detail-reason">{prettyReason(ticket.reason)}</p>}

      {!isAdmin && ticket.resolution_notes && (
        <div className="resolution">
          <strong>Resolution:</strong> {ticket.resolution_notes}
        </div>
      )}

      <div>
        <div className="section-label">Conversation</div>
        <Conversation context={ticket.conversation_context} showInternal={isAdmin} />
      </div>

      {isAdmin && <TicketEditor ticket={ticket} onSaved={onSaved} />}
    </aside>
  );
}

// mode "user": only the signed-in user's tickets, read-only
// mode "admin": every ticket, with the edit form
function TicketsPanel({ mode = "user", currentUser, refreshKey = 0 }) {
  const isAdmin = mode === "admin";
  const [tickets, setTickets] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  function loadTickets(silent = false) {
    if (!silent) setLoading(true);
    getTickets()
      .then((data) => {
        const all = Array.isArray(data) ? data : [];
        setTickets(isAdmin ? all : all.filter((t) => t.user_id === currentUser));
        setError(null);
      })
      .catch((err) => setError(err.message || String(err)))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadTickets(refreshKey > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey, currentUser, mode]);

  useEffect(() => {
    const interval = setInterval(() => loadTickets(true), 15000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, currentUser]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return tickets
      .filter((t) => {
        const matchesStatus = statusFilter === "all" || t.status === statusFilter;
        const matchesSearch =
          !q ||
          (t.ticket_id || "").toLowerCase().includes(q) ||
          (t.reason || "").toLowerCase().includes(q) ||
          (t.user_id || "").toLowerCase().includes(q);
        return matchesStatus && matchesSearch;
      })
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  }, [tickets, search, statusFilter]);

  const selected = tickets.find((t) => t.ticket_id === selectedId) || null;

  function handleSaved(updated) {
    setTickets((prev) => prev.map((t) => (t.ticket_id === updated.ticket_id ? { ...t, ...updated } : t)));
  }

  return (
    <div className="page">
      <div className="page-inner">
        <div className="page-head">
          <div>
            <h1 className="page-title">{isAdmin ? "All tickets" : "My tickets"}</h1>
            <p className="muted">
              {isAdmin
                ? "Review requests the assistant passed to a human, then update them."
                : "Requests the assistant passed to our support team."}
            </p>
          </div>
          <button type="button" className="btn-ghost" onClick={() => loadTickets(false)} disabled={loading}>
            <RefreshIcon size={16} />
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        <div className="toolbar">
          <div className="search">
            <SearchIcon size={16} />
            <label htmlFor="ticket-search" className="sr-only">Search tickets</label>
            <input
              id="ticket-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAdmin ? "Search by ticket, user or reason" : "Search tickets"}
            />
          </div>
          <StatusTabs value={statusFilter} onChange={setStatusFilter} />
        </div>

        <div className="tickets-layout">
          <div className="tickets-list">
            {error && <p className="error-text">Couldn't load tickets: {error}</p>}

            {!error && loading && tickets.length === 0 && <p className="muted empty">Loading tickets…</p>}

            {!error && !loading && tickets.length === 0 && (
              <p className="muted empty">
                {isAdmin ? "No tickets yet." : "No tickets yet. Ask the assistant for something that needs a person, like closing your account."}
              </p>
            )}

            {!error && tickets.length > 0 && filtered.length === 0 && (
              <p className="muted empty">No tickets match your search.</p>
            )}

            {filtered.length > 0 && (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Ticket</th>
                      <th scope="col">Reason</th>
                      {isAdmin && <th scope="col">User</th>}
                      <th scope="col">Status</th>
                      <th scope="col">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((t) => (
                      <tr
                        key={t.ticket_id}
                        className={t.ticket_id === selectedId ? "row row-active" : "row"}
                        onClick={() => setSelectedId(t.ticket_id)}
                      >
                        <td className="mono">
                          <button type="button" className="row-link" onClick={() => setSelectedId(t.ticket_id)}>
                            {t.ticket_id}
                          </button>
                        </td>
                        <td className="cell-reason" title={prettyReason(t.reason)}>
                          {prettyReason(t.reason)}
                        </td>
                        {isAdmin && <td className="muted">{t.user_id}</td>}
                        <td>
                          <StatusBadge status={t.status} />
                        </td>
                        <td className="muted">{formatDate(t.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {selected && (
            <TicketDetail
              ticket={selected}
              isAdmin={isAdmin}
              onClose={() => setSelectedId(null)}
              onSaved={handleSaved}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default TicketsPanel;
