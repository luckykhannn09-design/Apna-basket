import React from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  light?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 'md', light = true }) => {
  const iconDim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <svg
        className={`${iconDim} shrink-0`}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill={light ? '#FAF6F0' : '#3B0A18'} />
        <path
          d="M21 26C21 19.373 26.373 14 33 14C39.627 14 45 19.373 45 26"
          stroke="#D9A441"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M14 26H50L45.5 47C44.9 49.9 42.4 52 39.4 52H24.6C21.6 52 19.1 49.9 18.5 47L14 26Z"
          fill={light ? '#3B0A18' : '#FAF6F0'}
        />
        <path
          d="M24 36L30 42L42 31"
          stroke="#0E7C47"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`font-display font-extrabold tracking-tight leading-none whitespace-nowrap ${textSize} ${
          light ? 'text-[#FAF6F0]' : 'text-[#24060E]'
        }`}
      >
        APNA <span className={light ? 'text-[#D9A441]' : 'text-[#0E7C47]'}>BASKET</span>
      </span>
    </div>
  );
};
