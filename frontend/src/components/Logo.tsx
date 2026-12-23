/** The MyWay mark (a leaf on a green circle) with the name beside it. */
export function Logo() {
  return (
    <span className="logo">
      <svg width="40" height="40" viewBox="0 0 44 44" aria-hidden="true" focusable="false">
        <circle cx="22" cy="22" r="22" fill="#2B8A3E" />
        <path d="M12 32 C14 20 22 12 34 10 C32 22 24 30 12 32 Z" fill="#8CE99A" stroke="#1A2E1F" strokeWidth="2" />
        <path d="M12 32 L26 18" stroke="#1A2E1F" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="logo-name">MyWay</span>
    </span>
  );
}
