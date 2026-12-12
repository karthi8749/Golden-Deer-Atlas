import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

/**
 * Renders the user's untouched golden deer emblem PNG directly without altering
 * its colors or shape.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, className = '' }) => {
  return (
    <div
      className={`flex items-center justify-center select-none ${
        compact ? 'w-10 h-10' : 'py-1 w-full'
      } ${className}`}
    >
      <img
        src="./deer-logo.png"
        alt="Golden Deer Atlas"
        className={compact ? 'w-9 h-9 object-contain' : 'h-20 w-20 object-contain'}
      />
    </div>
  );
};
