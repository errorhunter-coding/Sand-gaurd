
import React from 'react';

interface GaugeProps {
  value: number;
  min: number;
  max: number;
  label: string;
  statusText?: string;
  colorClass?: string;
  bgColorClass?: string;
}

export const Gauge: React.FC<GaugeProps> = ({ 
  value, 
  min, 
  max, 
  label, 
  statusText,
  colorClass = "text-blue-600",
  bgColorClass = "bg-blue-50"
}) => {
  const percentage = Math.min(Math.max(((value - min) / (max - min)) * 100, 0), 100);
  const strokeWidth = 12;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <div className="flex flex-col items-center group">
      <div className={`relative inline-flex items-center justify-center p-4 rounded-full transition-all duration-500 ${bgColorClass}`}>
        <svg className="w-28 h-28 transform -rotate-90 drop-shadow-sm">
          <circle
            className="text-white/80"
            strokeWidth={strokeWidth}
            stroke="currentColor"
            fill="transparent"
            r={radius}
            cx="56"
            cy="56"
          />
          <circle
            className={`${colorClass} transition-all duration-1000 ease-out`}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            stroke="currentColor"
            fill="transparent"
            r={radius}
            cx="56"
            cy="56"
          />
        </svg>
        <div className="absolute flex flex-col items-center justify-center">
          <span className={`text-2xl font-black ${colorClass}`}>{value % 1 === 0 ? value : value.toFixed(1)}</span>
        </div>
      </div>
      <div className="mt-4 text-center">
        <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">{label}</span>
        {statusText && (
          <span className={`inline-block px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${colorClass.replace('text-', 'bg-').replace('500', '100')} ${colorClass} ${colorClass.replace('text-', 'border-').replace('500', '200')}`}>
            {statusText}
          </span>
        )}
      </div>
    </div>
  );
};
