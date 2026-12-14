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
        src={compact ? './deer-logo-sm.png' : './deer-logo.png'}
        alt="Golden Deer Atlas"
        width={compact ? 48 : 96}
        height={compact ? 48 : 96}
        decoding="async"
        className={compact ? 'w-12 h-12 object-contain' : 'w-24 h-24 object-contain drop-shadow-sm'}
      />
    </div>
  );
};
