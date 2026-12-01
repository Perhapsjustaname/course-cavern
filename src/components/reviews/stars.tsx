import { cn } from '@/lib/cn';

export const STAR_PATH = 'M10 1.6 12.6 6.9 18.4 7.7 14.2 11.8 15.2 17.6 10 14.8 4.8 17.6 5.8 11.8 1.6 7.7 7.4 6.9Z';

export const formatRating = (n: number) => n.toFixed(1);

function Row({ className }: { className: string }) {
  return (
    <span aria-hidden="true" className={cn('flex w-max', className)}>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className="h-[1em] w-[1em] shrink-0" fill="currentColor">
          <path d={STAR_PATH} />
        </svg>
      ))}
    </span>
  );
}

/** Five stars filled to the rating, part stars included. Size it with font size. */
export function Stars({ value, className }: { value: number; className?: string }) {
  const filled = (Math.max(0, Math.min(5, value)) / 5) * 100;
  return (
    <span role="img" aria-label={`Rated ${formatRating(value)} out of 5`} className={cn('relative inline-flex shrink-0', className)}>
      <Row className="text-md-outline-variant" />
      <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${filled}%` }}>
        <Row className="text-md-primary" />
      </span>
    </span>
  );
}
