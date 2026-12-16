// Shared pieces for the user Tickets page and the Admin page.

export const STATUS = {
  pending: { label: "Pending", className: "badge badge-amber" },
  in_progress: { label: "In progress", className: "badge badge-blue" },
  resolved: { label: "Resolved", className: "badge badge-green" },
};

export const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
];

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, className: "badge" };
  return <span className={s.className}>{s.label}</span>;
}

export function formatDate(iso, withTime = false) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

// A one-word code like "account_closure_request" -> "Account closure request".
// A sentence (it has spaces) keeps its underscores, so "txn_001" stays as is.
export function prettyReason(reason = "") {
  const raw = (reason || "").trim();
  const text = /\s/.test(raw) ? raw : raw.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Short heading for a ticket; long reasons are cut and shown in full below it.
export function ticketTitle(ticket) {
  const text = prettyReason(ticket.reason || ticket.category || "Support request");
  return text.length > 60 ? text.slice(0, 57).trimEnd() + "…" : text;
}

export function StatusTabs({ value, onChange }) {
  return (
    <div className="tabs" role="tablist" aria-label="Filter by status">
      {STATUS_FILTERS.map((f) => (
        <button
          key={f.value}
          type="button"
          role="tab"
          aria-selected={value === f.value}
          className={value === f.value ? "tab tab-active" : "tab"}
          onClick={() => onChange(f.value)}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}

// showInternal = true also shows tool results and system lines (admin view)
export function Conversation({ context, showInternal = false }) {
  const visible = (context || []).filter((m) => {
    if (!m.message || !m.message.trim()) return false;
    if (m.role === "user" || m.role === "assistant") return true;
    if (m.role === "system") return false;
    return showInternal;
  });

  if (visible.length === 0) {
    return <p className="muted small">No conversation details.</p>;
  }

  return (
    <div className="convo">
      {visible.map((m, i) => {
        if (m.role === "user") return <div key={i} className="convo-user">{m.message}</div>;
        if (m.role === "assistant") return <div key={i} className="convo-assistant">{m.message}</div>;
        return (
          <div key={i} className="convo-internal">
            {m.role}: {m.message}
          </div>
        );
      })}
    </div>
  );
}
