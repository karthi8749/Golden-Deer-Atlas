import React, { useId } from 'react';

/**
 * Architectural Golden Deer botanical antler-sprig SVG pattern backdrop for the navy sidebar.
 * Even half-drop staggered repeat across the entire sidebar height with balanced warmth and contrast.
 */
export const SidebarPatternBackdrop: React.FC = () => {
  const uid = useId().replace(/:/g, '');
  const patternId = `gd-sidebar-pat-${uid}`;
  const gradId = `gd-sidebar-gold-${uid}`;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" aria-hidden="true">
      {/* Subtle architectural dual radial lighting across the sidebar like the reference */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            'radial-gradient(140% 42% at 50% 10%, rgba(200, 155, 60, 0.16) 0%, rgba(122, 86, 64, 0.08) 44%, transparent 80%)',
            'radial-gradient(120% 45% at 50% 78%, rgba(200, 155, 60, 0.07) 0%, rgba(15, 29, 54, 0) 75%)',
          ].join(', '),
        }}
      />

      {/* Full-height staggered SVG brand leaf-sprig pattern — clearly visible top to bottom */}
      <svg
        className="w-full h-full"
        style={{
          opacity: 0.17,
          maskImage:
            'linear-gradient(180deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,1) 20%, rgba(0,0,0,0.95) 82%, rgba(0,0,0,0.72) 100%)',
          WebkitMaskImage:
            'linear-gradient(180deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,1) 20%, rgba(0,0,0,0.95) 82%, rgba(0,0,0,0.72) 100%)',
        }}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F7D87C" />
            <stop offset="55%" stopColor="#E0B85C" />
            <stop offset="100%" stopColor="#C89B3C" />
          </linearGradient>

          {/* Compact half-drop tile (~3 sprigs wide across sidebar, ~14 rows tall) */}
          <pattern id={patternId} width="78" height="56" patternUnits="userSpaceOnUse">
            {/* Row 1 fuller botanical sprig (tilted up-right) */}
            <g transform="translate(8, 4) scale(0.68)" fill={`url(#${gradId})`}>
              {/* Graceful curved twig stem */}
              <path d="M 3 26 Q 9 20 18 17 Q 12 22 4.5 27 Z" />
              {/* Fuller upright curved almond leaf */}
              <path d="M 10 19 C 7 12 9 5 14 2 C 17 7 16 14 11.5 19 Z" />
              {/* Fuller angled-right almond leaf */}
              <path d="M 14 18 C 18 11 25 8 33 9 C 28 15 21 19 14 18 Z" />
              {/* Lower compact curved leaf */}
              <path d="M 11 20 C 16 20 22 23 25 28 C 19 28 13 24 11 20 Z" />
            </g>

            {/* Row 2 staggered & mirrored sprig (tilted up-left) */}
            <g transform="translate(70, 32) scale(-0.68, 0.68)" fill={`url(#${gradId})`}>
              <path d="M 3 26 Q 9 20 18 17 Q 12 22 4.5 27 Z" />
              <path d="M 10 19 C 7 12 9 5 14 2 C 17 7 16 14 11.5 19 Z" />
              <path d="M 14 18 C 18 11 25 8 33 9 C 28 15 21 19 14 18 Z" />
              <path d="M 11 20 C 16 20 22 23 25 28 C 19 28 13 24 11 20 Z" />
            </g>
          </pattern>
        </defs>

        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>

      {/* Subtle perimeter depth so edges & footer stay clean without hiding the pattern */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(9, 18, 35, 0.14) 0%, rgba(9, 18, 35, 0) 18%, rgba(9, 18, 35, 0) 80%, rgba(9, 18, 35, 0.28) 100%)',
        }}
      />
    </div>
  );
};
