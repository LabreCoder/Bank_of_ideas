// Small flag for each interface language (top bar menu and Settings → Language).
export default function LanguageFlag({ id, className = "" }) {
  if (id === "pt-BR") {
    return (
      <svg viewBox="0 0 20 14" className={className} aria-hidden="true">
        <rect width="20" height="14" rx="2" fill="#009c3b" />
        <path d="M10 2 18 7 10 12 2 7Z" fill="#ffdf00" />
        <circle cx="10" cy="7" r="3" fill="#002776" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 14" className={className} aria-hidden="true">
      <rect width="20" height="14" rx="2" fill="#fff" />
      <path d="M0 1h20M0 3h20M0 5h20M0 7h20M0 9h20M0 11h20M0 13h20" stroke="#b22234" strokeWidth="1.1" />
      <rect width="9" height="7.5" fill="#3c3b6e" />
    </svg>
  );
}
