import { useState } from "react";
import { verifyUser } from "../api";
import Logo from "./Logo";
import { ArrowRightIcon, ShieldIcon, WalletIcon, FileIcon, PersonIcon } from "./Icons";

const ACCOUNTS = [
  {
    id: "user_a",
    verified: true,
    name: "User A",
    initial: "A",
    badge: "Verified",
    tone: "green",
    text: "Full access to balance and transactions",
  },
  {
    id: "user_b",
    verified: false,
    name: "User B",
    initial: "B",
    badge: "Not verified",
    tone: "amber",
    text: "See how unverified users are protected",
  },
];

const STEPS = [
  { title: "Pick an account", text: "User A is verified. User B shows how the assistant protects account data." },
  { title: "Ask in plain words", text: "Type a question, or tap a suggestion on the first chat screen." },
  { title: "Need a person?", text: "Ask to close your account or report fraud, and a support ticket is created." },
  { title: "Resolve as admin", text: "Sign in as Admin to see every ticket, change its status and add notes." },
];

const CAPABILITIES = [
  {
    Icon: WalletIcon,
    tone: "green",
    title: "Your account",
    text: "Balance, transaction status and refund eligibility. Verified users only.",
    examples: ["What is my balance?", "What's the status of txn_001?", "Is txn_003 eligible for a refund?"],
  },
  {
    Icon: FileIcon,
    tone: "blue",
    title: "Bank policies",
    text: "Answers from policy documents: refunds, fees, KYC and terms.",
    examples: ["What is the refund policy?", "What are the fees for transfers?", "What documents do I need for KYC?"],
  },
  {
    Icon: PersonIcon,
    tone: "amber",
    title: "Human support",
    text: "Requests that need a person become a ticket you can track in Tickets.",
    examples: ["I want to close my account", "Report fraud on my account"],
  },
];

const TRANSACTIONS = [
  { id: "txn_001", desc: "Rent payment", amount: "-$1,200.00", status: "Completed", note: "Not eligible for a refund" },
  { id: "txn_002", desc: "Grocery store", amount: "-$450.00", status: "Completed", note: "Not eligible for a refund" },
  { id: "txn_003", desc: "Subscription – Streamify", amount: "-$89.99", status: "Disputed", note: "Eligible for a refund" },
];

const GOOD_TO_KNOW = [
  "Each answer has a small tag showing where it came from: Account data, Policy search or Human support.",
  "User B can still ask about policies, but account questions are blocked until the account is verified.",
  "FinAssist never asks for your OTP, PIN, password or account number in chat.",
  "Ask one thing at a time, and include the transaction ID for transaction questions.",
  "Admin opens the support view for this demo without a password.",
  "Opening a new chat clears the screen. Log out to fully reset the conversation.",
];

function Login({ onLogin, onAdminLogin }) {
  const [pending, setPending] = useState(null);
  const [error, setError] = useState(null);

  async function handleUserClick(account) {
    if (pending) return;
    setPending(account.id);
    setError(null);
    try {
      const result = await verifyUser(account.id, account.verified);
      if (!result?.session_id) throw new Error("No session returned");
      onLogin(result.session_id, account.id);
    } catch (err) {
      console.error("verifyUser failed:", err);
      setError("Couldn't reach the server. Please try again.");
      setPending(null);
    }
  }

  return (
    <div className="landing">
      <header className="landing-header">
        <Logo size={34} />
        <nav className="landing-nav">
          <a href="#how" className="link-quiet">How to use</a>
          <a href="#start" className="btn-primary btn-small">Get started</a>
        </nav>
      </header>

      <section id="start" className="hero">
        <div className="hero-text">
          <span className="eyebrow">AI BANKING SUPPORT ASSISTANT</span>
          <h1 className="hero-title">
            Banking help,
            <br />
            <span className="text-green">answered in seconds.</span>
          </h1>
          <p className="hero-sub">
            Check balances, track transactions, see refund eligibility and reach a human when you need one — all in
            one chat.
          </p>
        </div>

        <div className="signin-card">
          <h2 className="signin-title">Choose how to sign in</h2>

          {ACCOUNTS.map((a) => (
            <button
              key={a.id}
              type="button"
              className="account"
              onClick={() => handleUserClick(a)}
              disabled={!!pending}
            >
              <span className={`avatar avatar-lg avatar-${a.tone}`}>{a.initial}</span>
              <span className="account-text">
                <span className="account-name">
                  {a.name} <span className={`badge badge-${a.tone}`}>{a.badge}</span>
                </span>
                <span className="account-sub">{pending === a.id ? "Signing in…" : a.text}</span>
              </span>
              <ArrowRightIcon size={20} />
            </button>
          ))}

          <div className="divider">
            <span>Support team</span>
          </div>

          <button type="button" className="account" onClick={onAdminLogin} disabled={!!pending}>
            <span className="avatar avatar-lg avatar-blue">
              <ShieldIcon size={22} />
            </span>
            <span className="account-text">
              <span className="account-name">
                Admin <span className="badge badge-blue">Support</span>
              </span>
              <span className="account-sub">Review and resolve support tickets</span>
            </span>
            <ArrowRightIcon size={20} />
          </button>

          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
        </div>
      </section>

      <section id="how" className="how">
        <div className="how-inner">
          <div className="how-head">
            <span className="eyebrow-plain">HOW TO USE</span>
            <h2 className="how-title">Everything you need to try FinAssist</h2>
          </div>

          <div className="steps">
            {STEPS.map((s, i) => (
              <div key={s.title} className="step">
                <span className="step-num">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>

          <h3 className="how-sub">What you can ask</h3>
          <div className="caps">
            {CAPABILITIES.map(({ Icon, tone, title, text, examples }) => (
              <div key={title} className="cap">
                <span className={`cap-icon avatar-${tone}`}>
                  <Icon size={20} />
                </span>
                <h4>{title}</h4>
                <p>{text}</p>
                <div className="chips">
                  {examples.map((e) => (
                    <span key={e} className="chip">
                      “{e}”
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="how-grid">
            <div className="panel">
              <h3 className="panel-title">User A's transactions</h3>
              <p className="muted small">Use these IDs for transaction and refund questions.</p>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">ID</th>
                      <th scope="col">Description</th>
                      <th scope="col">Amount</th>
                      <th scope="col">Status</th>
                      <th scope="col">Refund</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TRANSACTIONS.map((t) => (
                      <tr key={t.id}>
                        <td className="mono">{t.id}</td>
                        <td>{t.desc}</td>
                        <td className="mono">{t.amount}</td>
                        <td>
                          <span className={t.status === "Disputed" ? "badge badge-amber" : "badge badge-green"}>
                            {t.status}
                          </span>
                        </td>
                        <td className="muted">{t.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="panel">
              <h3 className="panel-title">Good to know</h3>
              <ul className="know-list">
                {GOOD_TO_KNOW.map((k) => (
                  <li key={k}>{k}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Login;
