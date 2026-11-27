export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c3aed" />
          <stop offset="1" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="100" height="100" rx="28" fill="url(#logo-g)" />
      <rect x="30" y="24" width="10" height="52" rx="5" fill="#fff" />
      <path d="M49 66 C 57 50, 65 80, 77 60" stroke="#fff" strokeWidth="7.5" strokeLinecap="round" fill="none" />
      <path d="M68 20 Q68 33 81 33 Q68 33 68 46 Q68 33 55 33 Q68 33 68 20 Z" fill="#fff" />
    </svg>
  );
}
