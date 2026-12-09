import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  inverted?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showWordmark = true,
  inverted,
  className = '',
}) => {
  const iconDim = size === 'sm' ? 22 : size === 'lg' ? 32 : 26;
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';
  const primaryColor =
    inverted === undefined ? 'var(--ts-logo-ring)' : inverted ? '#EFE6D5' : '#243642';
  const shadowColor =
    inverted === undefined ? 'var(--ts-logo-shadow)' : inverted ? '#C47E47' : '#7A2836';

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none ${className}`}>
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Offset shadow disc representing the operational time shadow */}
        <circle cx="18.5" cy="17.5" r="8.5" fill={shadowColor} />
        {/* Primary dial ring */}
        <circle cx="13.5" cy="13.5" r="8.5" stroke={primaryColor} strokeWidth="2.1" />
        {/* Restrained dial hands */}
        <path
          d="M13.5 8.5V13.5L16.75 15.6"
          stroke={primaryColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span
          className={`font-display tracking-tight font-normal whitespace-nowrap shrink-0 ${textSize}`}
          style={{ color: primaryColor }}
        >
          Time Shadow
        </span>
      )}
    </span>
  );
};
