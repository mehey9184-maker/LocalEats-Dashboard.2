import React from 'react';

interface LocalEatsLogoProps {
  width?: number | string;
  height?: number | string;
  className?: string;
  
}

/** Reuse the owner’s original, repository-tracked brand artwork.
 *  Wide slots show the original wordmark; the square badge retains the original artwork.
 */
export const LocalEatsLogo: React.FC<LocalEatsLogoProps> = ({
  width = 240,
  height = 64,
  className = '',
  
}) => {
  const iconOnly = false;
  return (
    <div className={`relative inline-flex items-center justify-center select-none ${'rounded-xl'} ${className}`}>
      <div aria-hidden="true" className="absolute inset-0 rounded-xl bg-white/10 border border-white/20 backdrop-blur-md" />
      <span role="img" aria-label="LocalEats Partner"
        className="relative z-[1] inline-flex max-w-full items-center gap-1 overflow-hidden"
        style={{ width, height }}>
        <span aria-hidden="true" className="h-full aspect-square shrink-0 overflow-hidden rounded-md">
          <img src="/logo.png" alt="" draggable={false}
            className="block h-full w-full object-cover" style={{ objectPosition: '50% 50%' }} />
        </span>
        {!iconOnly && <span aria-hidden="true" className="h-full min-w-0 flex-1 overflow-hidden rounded-sm">
          <img src="/logo.png" alt="" draggable={false}
            className="block h-full w-full object-cover" style={{ objectPosition: '50% 48%' }} />
        </span>}
      </span>
    </div>
  );
};
