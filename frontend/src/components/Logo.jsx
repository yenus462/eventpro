import "./Logo.css";

// The EventPro mark and name. light = white text, for dark backgrounds.
function Logo({ light = false, size = 36 }) {
  return (
    <span className={light ? "logo logo-light" : "logo"}>
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <rect width="40" height="40" rx="11" fill="#4f46e5" />
        <path
          d="M8 16a3 3 0 0 1 0 6v3a2 2 0 0 0 2 2h20a2 2 0 0 0 2-2v-3a3 3 0 0 1 0-6v-3a2 2 0 0 0-2-2H10a2 2 0 0 0-2 2z"
          fill="#ffffff"
        />
        <circle cx="30" cy="9" r="3.5" fill="#f97316" />
      </svg>
      <span className="logo-text">
        Event<span>Pro</span>
      </span>
    </span>
  );
}

export default Logo;