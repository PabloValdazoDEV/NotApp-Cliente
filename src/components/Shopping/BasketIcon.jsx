export default function BasketIcon({ checked = false, ...props }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="m8 9 4-6 4 6M3 9h18l-2 11H5L3 9Z" />
      {checked ? <path d="m8 14 3 3 5-6" /> : <path d="M9 13v3m6-3v3" />}
    </svg>
  );
}
