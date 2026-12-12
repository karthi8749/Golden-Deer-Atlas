import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, className = '' }) => {
  return (
    <div
      className={`flex items-center justify-center select-none shrink-0 ${
        compact ? 'w-11 h-11 sm:w-12 sm:h-12' : 'py-1 w-full'
      } ${className}`}
    >
      <img
        src="./deer-logo.png"
        alt="Golden Deer Atlas"
        className={compact ? 'w-11 h-11 sm:w-12 sm:h-12 object-contain' : 'h-24 w-24 object-contain'}
      />
    </div>
  );
};
