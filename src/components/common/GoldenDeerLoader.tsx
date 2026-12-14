import React, { useId, useState } from 'react';

export const GoldenDeerLoader: React.FC<{
  size?: number;
  label?: string;
  sublabel?: string;
  compact?: boolean;
  syncWithBoot?: boolean;
}> = ({ size = 152, label, sublabel, compact = false, syncWithBoot = false }) => {
  const uid = useId().replace(/:/g, '');
  const arc1Id = `gd-arc1-${uid}`;
  const arc2Id = `gd-arc2-${uid}`;
  const dotsId = `gd-dots-${uid}`;
  const auraId = `gd-aura-${uid}`;
  const [bootDelayMs] = useState<number>(() => {
    if (!syncWithBoot || typeof window === 'undefined') return 0;
    const t0 = (window as Window & { __gdSplashT0?: number }).__gdSplashT0;
    if (typeof t0 !== 'number') return 0;
    return Math.max(0, Math.round(performance.now() - t0));
  });
  const animSyncStyle = bootDelayMs > 0 ? { animationDelay: `-${bootDelayMs}ms` } : undefined;
  const logoSrc = compact || size <= 220 ? './deer-logo-sm.png' : './deer-logo.png';

  return (
    <div className="flex flex-col items-center justify-center gap-3 select-none">
      <div
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
        role="status"
        aria-label={label || 'Loading'}
      >
        <svg
          viewBox="0 0 200 200"
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            {/* Ambient subtle navy/gold radial glow matching app theme */}
            <radialGradient id={auraId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#C89B3C" stopOpacity="0.14" />
              <stop offset="68%" stopColor="#0F1D36" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#0F1D36" stopOpacity="0" />
            </radialGradient>

            {/* Rotating clockwise orbital arc gradients (fading tail -> bright metallic gold tip) */}
            <linearGradient id={arc1Id} gradientUnits="userSpaceOnUse" x1="190" y1="100" x2="28" y2="164">
              <stop offset="0%" stopColor="#9A701E" stopOpacity="0.06" />
              <stop offset="55%" stopColor="#C89B3C" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#F5D276" stopOpacity="1" />
            </linearGradient>

            <linearGradient id={arc2Id} gradientUnits="userSpaceOnUse" x1="10" y1="100" x2="172" y2="36">
              <stop offset="0%" stopColor="#9A701E" stopOpacity="0.06" />
              <stop offset="55%" stopColor="#C89B3C" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#F5D276" stopOpacity="1" />
            </linearGradient>

            {/* Subtle shaded gold gradient for inner precision dot constellation */}
            <linearGradient id={dotsId} gradientUnits="userSpaceOnUse" x1="20" y1="20" x2="180" y2="180">
              <stop offset="0%" stopColor="#F3D06B" stopOpacity="0.95" />
              <stop offset="48%" stopColor="#C89B3C" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#E0B85C" stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {/* Soft ambient backdrop disc */}
          <circle cx="100" cy="100" r="88" fill={`url(#${auraId})`} />

          {/* Thin base outer & inner orbital tracks */}
          <circle
            cx="100"
            cy="100"
            r="90"
            fill="none"
            stroke="var(--gd-gold)"
            strokeWidth="1"
            strokeOpacity="0.24"
          />
          <circle
            cx="100"
            cy="100"
            r="77"
            fill="none"
            stroke="var(--gd-border)"
            strokeWidth="0.75"
            strokeOpacity="0.55"
          />

          {/* Inner counter-rotating precision dotted gold ring */}
          <circle
            cx="100"
            cy="100"
            r="83"
            fill="none"
            stroke={`url(#${dotsId})`}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeDasharray="0.1 4.5563"
            className="gd-animate-spin-ccw"
            style={animSyncStyle}
          />

          {/* Outer clockwise rotating dual opposing gold sweep arcs */}
          <g className="gd-animate-spin-cw" style={animSyncStyle}>
            <circle
              cx="100"
              cy="100"
              r="90"
              fill="none"
              stroke={`url(#${arc1Id})`}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray="165 400.49"
              strokeDashoffset="0"
            />
            <circle
              cx="100"
              cy="100"
              r="90"
              fill="none"
              stroke={`url(#${arc2Id})`}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray="195 370.49"
              strokeDashoffset="-282.75"
            />
          </g>
        </svg>

        {/* Centered Golden Deer emblem inside the SVG rings */}
        <img
          src={logoSrc}
          alt="Golden Deer Atlas"
          className="absolute object-contain gd-animate-pulse-soft pointer-events-none"
          style={{ width: '58%', height: '58%', ...animSyncStyle }}
        />
      </div>

      {!compact && (label || sublabel) && (
        <div className="text-center space-y-1">
          {label && (
            <div className="text-sm font-semibold tracking-wide" style={{ color: 'var(--gd-text)' }}>
              {label}
            </div>
          )}
          {sublabel && (
            <div className="flex items-center justify-center gap-1.5 text-xs" style={{ color: 'var(--gd-muted)' }}>
              <span>{sublabel}</span>
              <span className="inline-flex gap-0.5" aria-hidden="true">
                <span className="w-1 h-1 rounded-full gd-dot-1" style={{ backgroundColor: 'var(--gd-gold)' }} />
                <span className="w-1 h-1 rounded-full gd-dot-2" style={{ backgroundColor: 'var(--gd-gold)' }} />
                <span className="w-1 h-1 rounded-full gd-dot-3" style={{ backgroundColor: 'var(--gd-gold)' }} />
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
