// FinAssist logo: green rounded square with an "F" and rising bars.

export function LogoMark({ size = 32 }) {
  return (
    <span className="logo-mark" style={{ width: size, height: size, borderRadius: size * 0.28 }}>
      <svg
        width={size * 0.56}
        height={size * 0.56}
        viewBox="0 0 24 24"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M6 20V5h10M6 12h7" />
        <path d="M16 20v-4M20 20v-8" />
      </svg>
    </span>
  );
}

function Logo({ size = 32 }) {
  return (
    <span className="logo">
      <LogoMark size={size} />
      <span className="logo-text" style={{ fontSize: size * 0.58 }}>
        FinAssist <span className="logo-ai">AI</span>
      </span>
    </span>
  );
}

export default Logo;
