import TicketsPanel from "./TicketsPanel";

// Admin sees every ticket and can update status and notes.
function AdminPanel() {
  return <TicketsPanel mode="admin" />;
}

export default AdminPanel;
