'use client';

export default function BrandLogo({ variant = 'light', showTagline = false, compact = false }) {
  const isDark = variant === 'dark';
  const cartColor = isDark ? '#F5A623' : '#EC6E12';
  const textColor = isDark ? '#FFF8EE' : '#4A210D';
  const taglineColor = isDark ? '#E8CDB5' : '#4A210D';
  const iconSize = compact ? 30 : showTagline ? 42 : 36;

  return (
    <span className={`brand-logo ${isDark ? 'brand-logo-dark' : 'brand-logo-light'} ${compact ? 'brand-logo-compact' : ''}`}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 64 60"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="brand-logo-icon"
        aria-hidden="true"
      >
        {/* Sprouting leaves */}
        <path
          d="M39 20C39 11.5 45.5 6.5 53.5 6C53.2 14 48.2 19.8 39 20Z"
          fill="#5B9A2F"
        />
        <path
          d="M39 20C43.2 14.2 48.5 10.5 53.5 6"
          stroke="#467A22"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M38.5 19.5C35.2 13.5 31 11 25.5 11.5C27.5 17 32 20.5 38.5 19.5Z"
          fill="#7EC242"
        />
        {/* Shopping cart handle & frame */}
        <path
          d="M5 12H11.5L18.5 39H46.5L53 20.5H14.5"
          stroke={cartColor}
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Basket grid lines */}
        <path
          d="M16.5 29H49.5M26.5 20.5L28 39M38.5 20.5L37 39"
          stroke={cartColor}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Base bar */}
        <path
          d="M18.5 46H46"
          stroke={cartColor}
          strokeWidth="3.8"
          strokeLinecap="round"
        />
        {/* Wheels */}
        <circle cx="22.5" cy="52.5" r="4.5" fill={cartColor} />
        <circle cx="42" cy="52.5" r="4.5" fill={cartColor} />
      </svg>

      <span className="brand-logo-text-wrap">
        <span className="brand-logo-wordmark" style={{ color: textColor }}>
          <span className="brand-logo-line">Well Connected</span>
          <span className="brand-logo-line">Store</span>
        </span>
        {showTagline && (
          <span className="brand-logo-tagline" style={{ color: taglineColor }}>
            Good Food. Better Life.
          </span>
        )}
      </span>
    </span>
  );
}
