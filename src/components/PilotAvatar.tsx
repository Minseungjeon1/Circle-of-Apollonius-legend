import React, { useState } from 'react';
import { PilotCharacter } from '../data/characters';

interface PilotAvatarProps {
  pilot: PilotCharacter;
  sizeClass?: string;
  className?: string;
}

export const PilotAvatar: React.FC<PilotAvatarProps> = ({
  pilot,
  sizeClass = 'w-12 h-12',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div
        className={`${sizeClass} rounded-lg flex items-center justify-center font-display font-extrabold text-sm border border-slate-700 bg-[#111A2E] shrink-0 ${className}`}
        style={{ color: pilot.accentColor }}
      >
        {pilot.name.slice(0, 2)}
      </div>
    );
  }

  return (
    <img
      src={pilot.portraitUrl}
      alt={`${pilot.name} 파일럿 초상화`}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${sizeClass} rounded-lg object-cover border border-slate-700 bg-[#111A2E] shrink-0 ${className}`}
    />
  );
};
