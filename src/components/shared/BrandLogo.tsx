import React from 'react';
import { cn } from '@/lib/formatting';

export const BrandLogo: React.FC<{ compact?: boolean; className?: string }> = ({ compact, className }) => (
  <div className={cn('inline-flex items-center gap-2.5', className)}>
    <div className="h-8 w-8 rounded-[9px] bg-forest flex items-center justify-center shrink-0">
      <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
        <path
          d="M16 6C16 6 8.5 14.8 8.5 20.2C8.5 24.5 11.86 28 16 28C20.14 28 23.5 24.5 23.5 20.2C23.5 14.8 16 6 16 6Z"
          fill="#F7F7F2"
        />
        <path
          d="M12.3 20.6C12.3 22.8 14 24.6 16 24.6"
          stroke="#244B3B"
          strokeWidth="1.9"
          strokeLinecap="round"
          opacity="0.3"
        />
      </svg>
    </div>
    {!compact && (
      <div className="leading-none">
        <span className="text-[15.5px] font-semibold tracking-tight text-ink">DoodhTrack</span>
      </div>
    )}
  </div>
);
