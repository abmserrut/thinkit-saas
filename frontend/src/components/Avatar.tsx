import React from 'react';

interface Props {
  src?: string;
  name: string;
  className?: string;
  onClick?: () => void;
}

export const Avatar: React.FC<Props> = ({ src, name, className = 'w-10 h-10 rounded-2xl', onClick }) => {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'T';

  if (src && src.trim().length > 0) {
    return (
      <img
        src={src}
        alt={name}
        onClick={onClick}
        className={`${className} object-cover block`}
      />
    );
  }

  return (
    <div
      onClick={onClick}
      aria-label={name}
      className={`${className} bg-gradient-to-tr from-indigo-600 to-emerald-500 text-white font-black flex items-center justify-center select-none text-xs`}
    >
      {initials}
    </div>
  );
};