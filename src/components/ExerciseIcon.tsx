import React from 'react';
import { Exercise, Equipment, MovementPattern } from '../types';

interface ExerciseIconProps {
  exercise: Pick<Exercise, 'equipo' | 'patronMovimiento' | 'grupoPrincipal'>;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

function getAccentStroke(pattern: MovementPattern): string {
  switch (pattern) {
    case 'Empuje horizontal':
    case 'Empuje vertical':
      return '#A3E635'; // Lime accent
    case 'Tirón horizontal':
    case 'Tirón vertical':
      return '#38BDF8'; // Sky blue
    case 'Sentadilla':
    case 'Bisagra de cadera':
    case 'Empuje de cadera':
      return '#34D399'; // Emerald
    case 'Aislamiento':
    default:
      return '#FBBF24'; // Amber
  }
}

function renderEquipmentGraphic(equipo: Equipment, accent: string) {
  switch (equipo) {
    case 'Mancuernas':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          {/* Left dumbbell */}
          <line x1="8" y1="18" x2="24" y2="10" stroke="#E4E4E7" strokeWidth="2.2" />
          <rect x="6.5" y="14.5" width="3.5" height="7" rx="1" transform="rotate(-26 8.25 18)" fill={accent} />
          <rect x="22" y="6.5" width="3.5" height="7" rx="1" transform="rotate(-26 23.75 10)" fill={accent} />
          {/* Secondary bar accent */}
          <line x1="11" y1="24" x2="25" y2="17" stroke="#71717A" strokeWidth="1.8" />
          <rect x="10" y="21.5" width="2.8" height="5" rx="0.8" transform="rotate(-26 11.4 24)" fill="#A1A1AA" />
          <rect x="23.2" y="14.5" width="2.8" height="5" rx="0.8" transform="rotate(-26 24.6 17)" fill="#A1A1AA" />
        </g>
      );

    case 'Barra libre':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <line x1="4" y1="16" x2="28" y2="16" stroke="#E4E4E7" strokeWidth="2.2" />
          <rect x="6" y="10" width="2.8" height="12" rx="1" fill={accent} />
          <rect x="9.5" y="11.5" width="2" height="9" rx="0.8" fill="#A1A1AA" />
          <rect x="23.2" y="10" width="2.8" height="12" rx="1" fill={accent} />
          <rect x="20.5" y="11.5" width="2" height="9" rx="0.8" fill="#A1A1AA" />
        </g>
      );

    case 'Polea':
      return (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Top pulley frame */}
          <line x1="6" y1="7" x2="26" y2="7" stroke="#71717A" strokeWidth="2" />
          <circle cx="16" cy="9.5" r="2.5" stroke="#E4E4E7" strokeWidth="1.8" fill="#18181B" />
          {/* Cable & handle */}
          <line x1="16" y1="12" x2="16" y2="21" stroke={accent} strokeWidth="2" strokeDasharray="2 1.5" />
          <path d="M10 21 L22 21" stroke="#E4E4E7" strokeWidth="2.4" />
          <circle cx="10" cy="21" r="1.4" fill={accent} />
          <circle cx="22" cy="21" r="1.4" fill={accent} />
        </g>
      );

    case 'Máquina guiada':
      return (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Machine frame */}
          <rect x="7" y="6" width="18" height="20" rx="2" stroke="#52525B" strokeWidth="1.6" />
          {/* Weight stack */}
          <rect x="10" y="9" width="7" height="2.4" rx="0.6" fill="#A1A1AA" />
          <rect x="10" y="12.5" width="7" height="2.4" rx="0.6" fill={accent} />
          <rect x="10" y="16" width="7" height="2.4" rx="0.6" fill={accent} />
          <rect x="10" y="19.5" width="7" height="2.4" rx="0.6" fill="#71717A" />
          {/* Guide rail */}
          <line x1="21" y1="8.5" x2="21" y2="23.5" stroke="#E4E4E7" strokeWidth="1.8" />
          <circle cx="21" cy="14" r="2" fill={accent} />
        </g>
      );

    case 'Máquina Smith':
      return (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Vertical rails */}
          <line x1="8" y1="6" x2="8" y2="26" stroke="#71717A" strokeWidth="2" />
          <line x1="24" y1="6" x2="24" y2="26" stroke="#71717A" strokeWidth="2" />
          <line x1="7" y1="7" x2="25" y2="7" stroke="#52525B" strokeWidth="1.5" />
          {/* Guided bar */}
          <line x1="5" y1="16" x2="27" y2="16" stroke="#E4E4E7" strokeWidth="2.2" />
          <rect x="6.5" y="12" width="3" height="8" rx="1" fill={accent} />
          <rect x="22.5" y="12" width="3" height="8" rx="1" fill={accent} />
        </g>
      );

    case 'Peso corporal':
    default:
      return (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Dynamic athletic human figure */}
          <circle cx="16" cy="8.5" r="2.6" fill={accent} />
          <path d="M9.5 14.5 L16 12.5 L22.5 14.5" stroke="#E4E4E7" strokeWidth="2.1" />
          <line x1="16" y1="12.5" x2="16" y2="19.5" stroke="#E4E4E7" strokeWidth="2.2" />
          <path d="M16 19.5 L11.5 25.5" stroke={accent} strokeWidth="2.1" />
          <path d="M16 19.5 L20.5 25.5" stroke={accent} strokeWidth="2.1" />
        </g>
      );
  }
}

/**
 * 100% local inline SVG icon tailored by equipment & movement pattern. Zero external requests.
 */
export const ExerciseIcon: React.FC<ExerciseIconProps> = ({
  exercise,
  size = 'md',
  className = ''
}) => {
  const accent = getAccentStroke(exercise.patronMovimiento);
  const sizeClasses =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
      ? 'w-12 h-12 rounded-xl'
      : 'w-10 h-10 rounded-xl';

  return (
    <div
      className={`${sizeClasses} bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" className="w-full h-full p-1">
        {renderEquipmentGraphic(exercise.equipo, accent)}
      </svg>
    </div>
  );
};
