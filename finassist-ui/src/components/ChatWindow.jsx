import { useEffect, useRef, useState } from "react";
import { askQuestion } from "../api";
import MessageBubble from "./MessageBubble";
import { LogoMark } from "./Logo";
import { ArrowUpIcon } from "./Icons";

const LIVE_TOOL_LABELS = {
  use_rag: "Searching policy documents",
  run_account_agent: "Checking your account",
  escalate_to_human: "Passing this to a human agent",
};

const SUGGESTIONS = [
  "What is my balance?",
  "What's the status of txn_001?",
  "What is the refund policy?",
  "I want to close my account",
];

function ChatWindow({ sessionId, currentUser, onMessageSent }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentTool, setCurrentTool] = useState(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, currentTool]);

  // Grow the text box with its content, up to a limit
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  }, [input]);

  async function handleSend(textOverride) {
    const question = (textOverride ?? input).trim();
    if (!question || loading) return;

    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setInput("");
    setLoading(true);
    setCurrentTool(null);

    try {
      const { tool, answer } = await askQuestion(question, sessionId, setCurrentTool);
      setMessages((prev) => [...prev, { role: "assistant", text: answer, source: tool }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: err.message || "Sorry, something went wrong reaching the server.",
          source: null,
        },
      ]);
      console.error("askQuestion failed:", err);
    } finally {
      setLoading(false);
      setCurrentTool(null);
      if (onMessageSent) onMessageSent();
      inputRef.current?.focus();
    }
  }

  function handleKeyDown(e) {
    // Enter sends, Shift+Enter adds a new line
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  }

  const isEmpty = messages.length === 0;
  const liveLabel = currentTool ? LIVE_TOOL_LABELS[currentTool] : null;
  const firstName = currentUser === "user_a" ? "User A" : currentUser === "user_b" ? "User B" : "";

  return (
    <div className="chat">
      <div className="chat-scroll">
        {isEmpty ? (
          <div className="chat-empty">
            <LogoMark size={48} />
            <h1 className="chat-empty-title">
              {firstName ? `How can I help, ${firstName}?` : "How can I help today?"}
            </h1>
            <div className="suggestions">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" className="suggestion" onClick={() => handleSend(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="chat-inner">
            {messages.map((msg, i) => (
              <MessageBubble key={i} {...msg} />
            ))}

            {loading && (
              <div className="msg-assistant">
                <LogoMark size={28} />
                <div className="thinking" role="status">
                  <span className="dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  {liveLabel ? `${liveLabel}…` : "Thinking…"}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="composer-wrap">
        <div className="composer">
          <label htmlFor="chat-input" className="sr-only">
            Message FinAssist
          </label>
          <textarea
            id="chat-input"
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isEmpty ? "Ask about your account…" : "Reply to FinAssist…"}
          />
          <button
            type="button"
            className="send-btn"
            aria-label="Send"
            onClick={() => handleSend()}
            disabled={loading || !input.trim()}
          >
            <ArrowUpIcon size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default ChatWindow;
