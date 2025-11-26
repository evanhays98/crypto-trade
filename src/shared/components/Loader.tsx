import React from 'react';

// Custom gentle ripple loader with subtle float/scale animations
export const Loader: React.FC<{ size?: number; className?: string; label?: string }>
  = ({ size = 24, className = '', label }) => {
  const px = `${size}px`;
  return (
    <div className={`inline-flex items-center gap-2 ${className}`} aria-label={label || 'Loading'} role="status">
      <style>{`
        @keyframes loaderPulse {
          0%, 100% { opacity: .5; transform: scale(1.2);  }
          50% { opacity: .3; transform: scale(0.8);  }
        }
      `}</style>
      <svg width={px} height={px} viewBox="0 0 64 64" className="text-blue-500" style={{ overflow: 'visible' }}>
        <defs>
          <linearGradient id="g-loader" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="100%" stopColor="#a78bfa" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="64" height="64" rx="18" fill="url(#g-loader)" />
        <g transform="translate(32 32)">
          {/* Inner pulse + slight float */}
          <circle r="5" fill="#ffffff" style={{ animation: 'loaderPulse 1s ease-in-out infinite' as any }} />
          {/* Middle ripple */}
          <circle r="12" fill="#ffffff" style={{ animation: 'loaderPulse 1s ease-in-out infinite', animationDelay: '80ms' as any, opacity: 0.6 }} />
          {/* Outer subtle pulse */}
          <circle r="19" fill="#ffffff" style={{ animation: 'loaderPulse 1s ease-in-out infinite', animationDelay: '160ms' as any, opacity: 0.6 }} />
          {/* Farthest circle with soft float */}
          <circle r="26" fill="#ffffff" style={{ animation: 'loaderPulse 1s ease-in-out infinite', animationDelay: '240ms' as any, opacity: 0.6 }} />
        </g>
      </svg>
      {label && <span className="text-xs text-blue-900">{label}</span>}
    </div>
  );
};

export default Loader;
