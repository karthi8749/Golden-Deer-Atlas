import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, className = '' }) => {
  return (
    <div
      className={`flex items-center justify-center select-none shrink-0 ${
        compact ? 'w-12 h-12' : 'w-24 h-24 mx-auto'
      } ${className}`}
    >
      <img
        src="./deer-logo.png"
        alt="Golden Deer Atlas"
        className={compact ? 'w-12 h-12 object-contain' : 'w-24 h-24 object-contain drop-shadow-sm'}
      />
    </div>
  );
};
