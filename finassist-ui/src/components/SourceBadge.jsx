import { FileIcon, WalletIcon, PersonIcon } from "./Icons";

// Small tag under an answer showing which agent/tool produced it.
export const TOOL_LABELS = {
  use_rag: { Icon: FileIcon, label: "Policy search" },
  run_account_agent: { Icon: WalletIcon, label: "Account data" },
  escalate_to_human: { Icon: PersonIcon, label: "Human support" },
};

function SourceBadge({ toolName }) {
  const badge = TOOL_LABELS[toolName];
  if (!badge) return null;
  const { Icon, label } = badge;

  return (
    <span className="source-badge">
      <Icon size={13} />
      {label}
    </span>
  );
}

export default SourceBadge;
