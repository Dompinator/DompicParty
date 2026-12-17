import { useState } from 'react';
import { Gamepad2 } from 'lucide-react';

interface GameCoverProps {
  src: string;
  alt: string;
  className?: string;
}

export function GameCover({ src, alt, className = '' }: GameCoverProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#2a1f3b] to-[#171122] text-[#ff9acb] ${className}`}
        aria-label={alt}
      >
        <Gamepad2 className="w-6 h-6 opacity-80" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
