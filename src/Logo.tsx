export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      {/* Arched frame */}
      <path
        d="M9 25V13.5a7 7 0 0 1 14 0V25"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Open left casement pane */}
      <path
        d="M9 13.5L4.2 11v14.2L9 25"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Open right casement pane */}
      <path
        d="M23 13.5L27.8 11v14.2L23 25"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Sill */}
      <path
        d="M3.5 25.5h25"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      {/* Quiet sun & water horizon */}
      <circle cx="16" cy="14.2" r="2.2" fill="currentColor" opacity="0.9" />
      <path
        d="M11.6 20.2c1.4-.9 3-.9 4.4 0s3 .9 4.4 0"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.78"
      />
    </svg>
  );
}
