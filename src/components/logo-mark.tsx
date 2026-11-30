/** The mountain with a cave in it. Cropped to the artwork so it lines up with whatever sits beside it. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="2.5 5 43 39" strokeLinejoin="round" className={className}>
      <path d="M44 42.5 32.5 20.5 28 25 18.5 6.5 4 42.5z" strokeWidth="3" className="fill-md-primary stroke-md-primary" />
      <path d="M33.5 43.5 30 33.5 24.5 28 18 28.5 13 34.5 10.5 43.5z" className="fill-md-primary-container stroke-md-primary-container" />
      <path d="M27 43.5 25.2 38 22.5 35.5 19 36 17 39 16 43.5z" className="fill-md-on-primary-container stroke-md-on-primary-container" />
    </svg>
  );
}
