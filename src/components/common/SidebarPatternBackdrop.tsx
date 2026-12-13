import React, { useId } from 'react';

/**
 * Architectural Golden Deer botanical antler-sprig SVG pattern backdrop for the navy sidebar.
 * Combines a subtle staggered half-drop gold sprig repeat with a warm crest glow and bottom fade.
 */
export const SidebarPatternBackdrop: React.FC = () => {
  const uid = useId().replace(/:/g, '');
  const patternId = `gd-sidebar-pat-${uid}`;
  const gradId = `gd-sidebar-gold-${uid}`;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" aria-hidden="true">
      {/* Upper subtle warm gold/earth ambient glow matching reference */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(135% 46% at 50% 12%, rgba(200, 155, 60, 0.17) 0%, rgba(122, 86, 64, 0.10) 42%, rgba(15, 29, 54, 0) 78%)',
        }}
      />

      {/* Repeating staggered SVG brand sprig pattern with gentle top-to-bottom fade */}
      <svg
        className="w-full h-full opacity-[0.11]"
        style={{
          maskImage:
            'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.72) 55%, rgba(0,0,0,0.18) 100%)',
          WebkitMaskImage:
            'linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.72) 55%, rgba(0,0,0,0.18) 100%)',
        }}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F5D276" />
            <stop offset="55%" stopColor="#E0B85C" />
            <stop offset="100%" stopColor="#B88728" />
          </linearGradient>

          {/* Half-drop staggered tile of Golden Deer 3-leaf antler sprig */}
          <pattern id={patternId} width="108" height="76" patternUnits="userSpaceOnUse">
            {/* Row 1 sprig (tilted up-right) */}
            <g transform="translate(10, 6) scale(0.9)" fill={`url(#${gradId})`}>
              {/* Curved stem */}
              <path d="M 4 29 C 9 23 14 19 19 17 C 14 21 9 25 5 30 Z" />
              {/* Upright curved leaf */}
              <path d="M 11 20 C 9 13 11 7 15 4 C 16 9 15 15 12 20 Z" />
              {/* Extended upper-right leaf */}
              <path d="M 15 19 C 19 13 26 10 33 11 C 28 16 22 19 15 19 Z" />
              {/* Lower balanced leaf */}
              <path d="M 12 22 C 17 22 22 25 25 29 C 19 28 14 25 12 22 Z" />
            </g>

            {/* Row 2 staggered & mirrored sprig (tilted up-left) */}
            <g transform="translate(96, 44) scale(-0.9, 0.9)" fill={`url(#${gradId})`}>
              <path d="M 4 29 C 9 23 14 19 19 17 C 14 21 9 25 5 30 Z" />
              <path d="M 11 20 C 9 13 11 7 15 4 C 16 9 15 15 12 20 Z" />
              <path d="M 15 19 C 19 13 26 10 33 11 C 28 16 22 19 15 19 Z" />
              <path d="M 12 22 C 17 22 22 25 25 29 C 19 28 14 25 12 22 Z" />
            </g>
          </pattern>
        </defs>

        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>

      {/* Bottom deep-navy vignette fade so nav footer stays clean and grounded */}
      <div
        className="absolute inset-0"
        style={{
          background: 'linear-gradient(180deg, rgba(9, 18, 35, 0) 56%, rgba(9, 18, 35, 0.65) 100%)',
        }}
      />
    </div>
  );
};
