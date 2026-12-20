import React from 'react';

interface PlanifyLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  subtitle?: string;
  className?: string;
}

export const PlanifyLogo: React.FC<PlanifyLogoProps> = ({
  size = 'md',
  showText = true,
  subtitle,
  className = '',
}) => {
  const dimensions = {
    sm: { box: 'w-7 h-7', text: 'text-sm' },
    md: { box: 'w-8 h-8', text: 'text-[15px]' },
    lg: { box: 'w-11 h-11', text: 'text-xl' },
  }[size];

  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`${dimensions.box} rounded-xl bg-brand flex items-center justify-center shrink-0 shadow-xs shadow-teal-900/20`}
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-[72%] h-[72%]" aria-hidden="true">
          <path
            d="M12 16h34M12 31h22M12 46h12"
            stroke="#FFFFFF"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M34 45l8 8 13-16"
            stroke="#99F6E4"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {showText && (
        <div className="leading-tight">
          <div className={`font-display font-bold tracking-tight text-ink ${dimensions.text}`}>
            Planify
          </div>
          {subtitle && (
            <div className="text-[10px] font-medium text-ink-muted tracking-wide uppercase">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
