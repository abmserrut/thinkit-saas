import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showSlogan?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ size = 'md', showSlogan = true }) => {
  const iconSize = size === 'sm' ? 'w-8 h-8 text-base' : size === 'lg' ? 'w-12 h-12 text-2xl' : 'w-10 h-10 text-xl';
  const titleSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="flex items-center gap-3 select-none group cursor-pointer">
      <div className={`relative ${iconSize} rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-emerald-400 flex items-center justify-center text-white font-black shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-transform duration-200`}>
        <span className="font-heading tracking-tighter">T</span>
        <span aria-hidden="true" className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white" />
      </div>
      <div>
        <div className={`font-black ${titleSize} tracking-tight text-slate-900 dark:text-white leading-none flex items-center gap-1`}>
          <span>Think</span>
          <span className="bg-gradient-to-r from-indigo-600 to-emerald-500 bg-clip-text text-transparent">it</span>
        </div>
        {showSlogan && (
          <p className="text-[10px] text-slate-600 dark:text-slate-400 font-semibold tracking-wider uppercase mt-1">
            The way you think
          </p>
        )}
      </div>
    </div>
  );
};