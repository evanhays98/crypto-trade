import React from 'react';

type LogoProps = {
  className?: string;
  size?: number; // pixel size for both container and svg
};

const Logo: React.FC<LogoProps> = ({ className, size = 32 }) => (
  <div className={`flex items-center gap-2 ${className || ''}`} style={{ lineHeight: 0 }}>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-label="Snipift logo"
    >
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="100%" stopColor="#a78bfa" />
        </linearGradient>
        <linearGradient id="glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.2" />
        </linearGradient>
      </defs>

      {/* Scalable rounded square (fills proportionally via viewBox) */}
      <rect x="0" y="0" width="64" height="64" rx="18" fill="url(#g)" />

      {/* Scalable spark mark */}
      <g transform="translate(32 32)">
        <circle r="26" fill="url(#glow)" opacity="0.6" />
        <circle r="19" fill="url(#glow)" opacity="0.6" />
        <circle r="12" fill="url(#glow)" opacity="0.6" />
        <circle r="5" fill="url(#glow)" opacity="0.6" />

      </g>

    </svg>
    <span className="text-blue-900 font-extrabold tracking-wide text-sm select-none">Snipift</span>
  </div>
);

export default Logo;
