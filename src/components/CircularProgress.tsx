import React from 'react';

interface CircularProgressProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  variant?: 'cyan' | 'emerald' | 'amber' | 'rose';
  children?: React.ReactNode;
}

export const CircularProgress: React.FC<CircularProgressProps> = ({
  value,
  size = 48,
  strokeWidth = 4,
  variant = 'cyan',
  children,
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference;

  const colorMap = {
    cyan: 'stroke-cyan-400',
    emerald: 'stroke-emerald-400',
    amber: 'stroke-amber-400',
    rose: 'stroke-rose-400',
  };

  const glowMap = {
    cyan: 'drop-shadow-[0_0_8px_rgba(6,182,212,0.5)]',
    emerald: 'drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]',
    amber: 'drop-shadow-[0_0_8px_rgba(245,158,11,0.5)]',
    rose: 'drop-shadow-[0_0_8px_rgba(244,63,94,0.5)]',
  };

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg className="rotate-[-90deg]" width={size} height={size}>
        {/* Track circle */}
        <circle
          className="stroke-slate-800"
          strokeWidth={strokeWidth}
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        {/* Progress bar */}
        <circle
          className={`${colorMap[variant]} ${glowMap[variant]} transition-all duration-500 ease-out`}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {children ? children : (
          <span className="text-[11px] font-mono font-bold text-white">
            {Math.round(value)}%
          </span>
        )}
      </div>
    </div>
  );
};

export const Sparkline: React.FC<{
  data?: number[];
  color?: string;
  height?: number;
  width?: number;
}> = ({
  data = [24, 38, 45, 32, 60, 52, 78, 64, 82],
  color = '#06b6d4',
  height = 24,
  width = 70,
}) => {
  const max = Math.max(...data, 100);
  const min = Math.min(...data, 0);
  const range = max - min || 1;

  const points = data
    .map((val, idx) => {
      const x = (idx / (data.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 6) - 3;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg width={width} height={height} className="overflow-visible shrink-0 opacity-80">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};
