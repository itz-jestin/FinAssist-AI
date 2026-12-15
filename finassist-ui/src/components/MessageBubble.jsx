import SourceBadge from "./SourceBadge";
import { LogoMark } from "./Logo";

// Removes markdown symbols (**bold**, * bullets, # headings, `code`) from LLM text
function cleanText(t = "") {
  return t
    .replace(/\*\*(.*?)\*\*/gs, "$1")
    .replace(/__(.*?)__/gs, "$1")
    .replace(/^\s*[*-]\s+/gm, "• ")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*/g, "")
    .trim();
}

function MessageBubble({ role, text, source }) {
  if (role === "user") {
    return <div className="msg-user">{text}</div>;
  }

  return (
    <div className="msg-assistant">
      <LogoMark size={28} />
      <div className="msg-assistant-body">
        <div className="msg-assistant-text">{cleanText(text)}</div>
        {source && <SourceBadge toolName={source} />}
      </div>
    </div>
  );
}

export default MessageBubble;
