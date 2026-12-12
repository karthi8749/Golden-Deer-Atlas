import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

/**
 * Renders the user's untouched Main_Logo.jpg inside a crisp pure-white background frame
 * so its original gold colors, gradient, and typography are never altered.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, className = '' }) => {
  return (
    <div
      className={`bg-white rounded-xl flex items-center justify-center shadow-sm border border-black/5 overflow-hidden select-none ${
        compact ? 'p-1 w-10 h-10' : 'p-2 w-full'
      } ${className}`}
    >
      <img
        src="./main-logo.jpg"
        alt="Golden Deer Atlas"
        className={compact ? 'w-8 h-8 object-contain' : 'h-20 w-auto max-w-full object-contain'}
      />
    </div>
  );
};
