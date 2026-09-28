import React from 'react';

interface XLaunchLogoProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

/**
 * Pixel-accurate vector replica of the xLaunch chevron pixel emblem
 * Two opposing chevron brackets formed of isometric 16-bit terminal green pixel cubes:
 * > < forming the iconic "X" mark.
 */
export const XLaunchLogo: React.FC<XLaunchLogoProps> = ({
  size = 32,
  className = '',
  glow = true,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className} ${glow ? 'drop-shadow-[0_0_8px_rgba(52,211,153,0.55)]' : ''}`}
    >
      {/* Dark rounded container if standalone */}
      <rect width="24" height="24" rx="6" fill="#0C1017" stroke="#1E293B" strokeWidth="0.8" />

      {/* Left Chevron ">" pixel matrix */}
      {/* Top diagonal */}
      <rect x="4.5" y="4.5" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="6" y="6" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="7.5" y="7.5" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="9" y="9" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      {/* Vertex */}
      <rect x="10.5" y="10.5" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="10.5" y="12" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      {/* Bottom diagonal */}
      <rect x="9" y="13.5" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="7.5" y="15" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="6" y="16.5" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="4.5" y="18" width="1.4" height="1.4" rx="0.2" fill="#34D399" />

      {/* Right Chevron "<" pixel matrix */}
      {/* Top diagonal */}
      <rect x="18" y="4.5" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="16.5" y="6" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="15" y="7.5" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="13.5" y="9" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      {/* Vertex */}
      <rect x="12" y="10.5" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="12" y="12" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      {/* Bottom diagonal */}
      <rect x="13.5" y="13.5" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="15" y="15" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="16.5" y="16.5" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
      <rect x="18" y="18" width="1.4" height="1.4" rx="0.2" fill="#34D399" />
    </svg>
  );
};

export const XLaunchWordmark: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({ size = 'md' }) => {
  const isSm = size === 'sm';
  const isLg = size === 'lg';

  return (
    <div className="flex items-center gap-2 select-none">
      <XLaunchLogo size={isSm ? 22 : isLg ? 34 : 26} />
      <div className="flex items-center">
        <span className={`font-mono font-bold tracking-tight text-white ${isSm ? 'text-xs' : isLg ? 'text-lg' : 'text-sm'}`}>
          xlaunch
        </span>
        <span className="text-emerald-400 font-mono font-bold">.work</span>
      </div>
    </div>
  );
};
