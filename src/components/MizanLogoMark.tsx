export function MizanLogoMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="64" height="64" rx="14" fill="#0F4C45" />
      <path d="M16 24H48" stroke="#FAFAF7" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M32 14V50" stroke="#FAFAF7" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M23 50H41" stroke="#FAFAF7" strokeWidth="2.5" strokeLinecap="round" />
      <path
        d="M19 24L14 35C14 37.7614 16.2386 40 19 40C21.7614 40 24 37.7614 24 35L19 24Z"
        stroke="#C8963E"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M45 24L40 35C40 37.7614 42.2386 40 45 40C47.7614 40 50 37.7614 50 35L45 24Z"
        stroke="#C8963E"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="14" r="2.75" fill="#C8963E" />
    </svg>
  );
}
