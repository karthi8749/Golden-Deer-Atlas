import React, { useId } from 'react';

/**
 * Clean Golden Deer SVG leaf-sprig brand pattern backdrop for the solid navy sidebar.
 * Pure flat #0F1D36 backdrop with crisp repeating gold sprigs and no radial/gradient smudge.
 */
export const SidebarPatternBackdrop: React.FC = () => {
  const uid = useId().replace(/:/g, '');
  const patternId = `gd-sidebar-pat-${uid}`;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" aria-hidden="true">
      <svg className="w-full h-full" style={{ opacity: 0.13 }}>
        <defs>
          <pattern id={patternId} width="78" height="56" patternUnits="userSpaceOnUse">
            {/* Row 1 sprig (tilted up-right) */}
            <g transform="translate(8, 4) scale(0.68)" fill="#E0B85C">
              <path d="M 3 26 Q 9 20 18 17 Q 12 22 4.5 27 Z" />
              <path d="M 10 19 C 7 12 9 5 14 2 C 17 7 16 14 11.5 19 Z" />
              <path d="M 14 18 C 18 11 25 8 33 9 C 28 15 21 19 14 18 Z" />
              <path d="M 11 20 C 16 20 22 23 25 28 C 19 28 13 24 11 20 Z" />
            </g>

            {/* Row 2 staggered & mirrored sprig (tilted up-left) */}
            <g transform="translate(70, 32) scale(-0.68, 0.68)" fill="#E0B85C">
              <path d="M 3 26 Q 9 20 18 17 Q 12 22 4.5 27 Z" />
              <path d="M 10 19 C 7 12 9 5 14 2 C 17 7 16 14 11.5 19 Z" />
              <path d="M 14 18 C 18 11 25 8 33 9 C 28 15 21 19 14 18 Z" />
              <path d="M 11 20 C 16 20 22 23 25 28 C 19 28 13 24 11 20 Z" />
            </g>
          </pattern>
        </defs>

        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
};
