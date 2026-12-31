const BURSTS = [
  { x: 92, y: 40, r: 34, rays: 14, color: '#e3c288', delay: 0 },
  { x: 186, y: 70, r: 22, rays: 12, color: '#faf5ee', delay: 1.3 },
  { x: 408, y: 66, r: 24, rays: 12, color: '#e3c288', delay: 2.1 },
  { x: 500, y: 38, r: 36, rays: 16, color: '#f1dec0', delay: 0.7 },
];

/** Gold and ivory fireworks around the new year. They hold still when the player prefers reduced motion. */
export function Fireworks({ year }: { year: number | null }) {
  return (
    <svg viewBox="0 0 594 112" className="block w-full select-none" role="img" aria-label={`Fireworks${year ? ` for ${year}` : ''} over a paper-cut village`}>
      {BURSTS.map((b) => (
        <g key={b.x} transform={`translate(${b.x} ${b.y})`}>
          <g className="firework" style={{ animationDelay: `${b.delay}s` }} stroke={b.color} fill={b.color} strokeWidth="1.1" strokeLinecap="round">
            {Array.from({ length: b.rays }, (_, i) => {
              const angle = (i / b.rays) * Math.PI * 2, reach = i % 2 ? b.r * 0.72 : b.r;
              const at = (d: number) => [Math.cos(angle) * d, Math.sin(angle) * d] as const;
              const [x1, y1] = at(reach * 0.35), [x2, y2] = at(reach * 0.84), [cx, cy] = at(reach);
              return (
                <g key={i}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} />
                  <circle cx={cx} cy={cy} r="1.5" stroke="none" />
                </g>
              );
            })}
          </g>
        </g>
      ))}
      {year && (
        <text x="297" y="78" textAnchor="middle" fill="#faf5ee" className="font-display" fontSize="66" fontWeight="600" letterSpacing="2" style={{ fontVariantNumeric: 'lining-nums' }}>
          {year}
        </text>
      )}
    </svg>
  );
}
