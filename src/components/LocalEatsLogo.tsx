import React from 'react';

interface LocalEatsLogoProps {
  width?: number | string;
  height?: number | string;
  className?: string;

}

export const LocalEatsLogo: React.FC<LocalEatsLogoProps> = ({
  width = 180, height = 48, className = '',
}) => (
  <span role="img" aria-label="LocalEats Partner" className={`inline-flex max-w-full items-center gap-2 select-none ${className}`} style={{width, height}}>
    <img src="/localeats-logo.svg" alt="" draggable={false} className="h-full aspect-square shrink-0 object-contain" />
    <span className="font-bold tracking-tight text-slate-900 dark:text-white leading-tight">Local<span className="text-[#c7430a]">Eats</span><small className="block text-[10px] tracking-widest uppercase text-slate-500">Partner</small></span>
  </span>
);
