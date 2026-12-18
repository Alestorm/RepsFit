import React, { useState, useEffect } from 'react';
import { MuscleGroup, MuscleRecoveryStatus } from '../types';

const BACK_MUSCLES: MuscleGroup[] = ['Espalda', 'Tríceps', 'Glúteos', 'Isquiotibiales'];

interface AnatomyMapProps {
  highlightedPrimary?: MuscleGroup;
  highlightedSecondary?: MuscleGroup[];
  recoveryStatusMap?: Map<MuscleGroup, MuscleRecoveryStatus>;
  onSelectMuscle?: (muscle: MuscleGroup) => void;
  selectedMuscle?: MuscleGroup | null;
  interactive?: boolean;
}

export const AnatomyMap: React.FC<AnatomyMapProps> = ({
  highlightedPrimary,
  highlightedSecondary = [],
  recoveryStatusMap,
  onSelectMuscle,
  selectedMuscle,
  interactive = true
}) => {
  const [view, setView] = useState<'front' | 'back'>(() =>
    highlightedPrimary && BACK_MUSCLES.includes(highlightedPrimary) ? 'back' : 'front'
  );

  useEffect(() => {
    if (highlightedPrimary) {
      setView(BACK_MUSCLES.includes(highlightedPrimary) ? 'back' : 'front');
    }
  }, [highlightedPrimary]);

  // Helper to determine the fill color of a muscle section
  const getMuscleFill = (muscle: MuscleGroup): string => {
    if (selectedMuscle === muscle) {
      return 'var(--accent-primary)';
    }

    if (highlightedPrimary === muscle) {
      return 'var(--accent-primary)';
    }

    if (highlightedSecondary.includes(muscle)) {
      return 'var(--accent-soft)';
    }

    if (recoveryStatusMap) {
      const status = recoveryStatusMap.get(muscle);
      if (status) {
        if (status.status === 'agujetas_altas') return '#EF4444'; // Red-500
        if (status.status === 'en_recuperacion') return '#FBBF24'; // Amber-400
        if (status.status === 'recuperado') return '#10B981'; // Emerald-500
      }
    }

    return '#27272A'; // Subtle base zinc-800
  };

  const getMuscleStroke = (muscle: MuscleGroup): string => {
    if (selectedMuscle === muscle || highlightedPrimary === muscle) {
      return 'var(--accent-primary)';
    }
    return '#3F3F46'; // zinc-700
  };

  const handleMuscleClick = (muscle: MuscleGroup) => {
    if (interactive && onSelectMuscle) {
      onSelectMuscle(muscle);
    }
  };

  return (
    <div className="flex flex-col items-center bg-[#18181B] rounded-2xl p-4 border border-[#27272A]">
      <div className="flex items-center justify-between w-full mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Mapa Anatómico Muscular
        </span>
        <div className="flex items-center bg-[#27272A] rounded-lg p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setView('front')}
            className={`px-3 py-1 rounded-md font-medium transition ${
              view === 'front' ? 'bg-[#09090B] text-zinc-100 shadow-sm' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Frente
          </button>
          <button
            type="button"
            onClick={() => setView('back')}
            className={`px-3 py-1 rounded-md font-medium transition ${
              view === 'back' ? 'bg-[#09090B] text-zinc-100 shadow-sm' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Espalda
          </button>
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="relative w-44 h-64 flex items-center justify-center">
        <svg
          viewBox="0 0 200 320"
          className="w-full h-full drop-shadow-md select-none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Head & Neck Base */}
          <circle cx="100" cy="30" r="18" fill="#18181B" stroke="#3F3F46" strokeWidth="2" />
          <path d="M 94 48 L 94 62 L 106 62 L 106 48 Z" fill="#27272A" />

          {view === 'front' ? (
            /* FRONT VIEW */
            <g id="muscles-front">
              {/* Hombros (Deltoides anterior/lateral) */}
              <path
                id="front-shoulders-left"
                d="M 66 68 C 60 70, 52 80, 56 96 C 60 92, 68 85, 72 80 Z"
                fill={getMuscleFill('Hombros')}
                stroke={getMuscleStroke('Hombros')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Hombros')}
              />
              <path
                id="front-shoulders-right"
                d="M 134 68 C 140 70, 148 80, 144 96 C 140 92, 132 85, 128 80 Z"
                fill={getMuscleFill('Hombros')}
                stroke={getMuscleStroke('Hombros')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Hombros')}
              />

              {/* Pecho (Pectoral mayor) */}
              <path
                id="front-chest-left"
                d="M 74 72 C 84 70, 97 74, 98 96 C 88 100, 72 98, 70 82 Z"
                fill={getMuscleFill('Pecho')}
                stroke={getMuscleStroke('Pecho')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Pecho')}
              />
              <path
                id="front-chest-right"
                d="M 126 72 C 116 70, 103 74, 102 96 C 112 100, 128 98, 130 82 Z"
                fill={getMuscleFill('Pecho')}
                stroke={getMuscleStroke('Pecho')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Pecho')}
              />

              {/* Bíceps */}
              <path
                id="front-biceps-left"
                d="M 54 98 C 50 110, 52 124, 58 132 C 62 126, 64 112, 60 100 Z"
                fill={getMuscleFill('Bíceps')}
                stroke={getMuscleStroke('Bíceps')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Bíceps')}
              />
              <path
                id="front-biceps-right"
                d="M 146 98 C 150 110, 148 124, 142 132 C 138 126, 136 112, 140 100 Z"
                fill={getMuscleFill('Bíceps')}
                stroke={getMuscleStroke('Bíceps')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Bíceps')}
              />

              {/* Antebrazo Frontal */}
              <path
                id="front-forearm-left"
                d="M 58 136 C 54 148, 50 162, 46 174 C 52 174, 58 160, 62 144 Z"
                fill={getMuscleFill('Antebrazo')}
                stroke={getMuscleStroke('Antebrazo')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Antebrazo')}
              />
              <path
                id="front-forearm-right"
                d="M 142 136 C 146 148, 150 162, 154 174 C 148 174, 142 160, 138 144 Z"
                fill={getMuscleFill('Antebrazo')}
                stroke={getMuscleStroke('Antebrazo')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Antebrazo')}
              />

              {/* Abdomen (Recto abdominal) */}
              <path
                id="front-abs"
                d="M 86 102 L 114 102 L 112 148 L 88 148 Z"
                fill={getMuscleFill('Abdomen')}
                stroke={getMuscleStroke('Abdomen')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Abdomen')}
              />

              {/* Pelvis / Glúteo frontal */}
              <path
                d="M 84 150 L 116 150 L 122 172 L 78 172 Z"
                fill="#27272A"
                stroke="#3F3F46"
                strokeWidth="1.5"
              />

              {/* Cuádriceps */}
              <path
                id="front-quad-left"
                d="M 78 176 C 74 196, 76 226, 82 242 C 92 242, 98 214, 96 176 Z"
                fill={getMuscleFill('Cuádriceps')}
                stroke={getMuscleStroke('Cuádriceps')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Cuádriceps')}
              />
              <path
                id="front-quad-right"
                d="M 122 176 C 126 196, 124 226, 118 242 C 108 242, 102 214, 104 176 Z"
                fill={getMuscleFill('Cuádriceps')}
                stroke={getMuscleStroke('Cuádriceps')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Cuádriceps')}
              />

              {/* Aductores (Inner Thighs) */}
              <path
                id="front-adductors-left"
                d="M 90 176 L 96 176 C 97 198, 95 220, 92 238 C 88 232, 87 206, 90 176 Z"
                fill={getMuscleFill('Aductores')}
                stroke={getMuscleStroke('Aductores')}
                strokeWidth="1.3"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Aductores')}
              />
              <path
                id="front-adductors-right"
                d="M 110 176 L 104 176 C 103 198, 105 220, 108 238 C 112 232, 113 206, 110 176 Z"
                fill={getMuscleFill('Aductores')}
                stroke={getMuscleStroke('Aductores')}
                strokeWidth="1.3"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Aductores')}
              />

              {/* Rodillas Base */}
              <circle cx="83" cy="248" r="4.5" fill="#18181B" stroke="#3F3F46" />
              <circle cx="117" cy="248" r="4.5" fill="#18181B" stroke="#3F3F46" />

              {/* Pantorrillas Frontales (Tibial / Gastrocnemio) */}
              <path
                id="front-calves-left"
                d="M 80 254 C 76 270, 78 292, 82 304 C 88 304, 90 286, 88 254 Z"
                fill={getMuscleFill('Pantorrillas')}
                stroke={getMuscleStroke('Pantorrillas')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Pantorrillas')}
              />
              <path
                id="front-calves-right"
                d="M 120 254 C 124 270, 122 292, 118 304 C 112 304, 110 286, 112 254 Z"
                fill={getMuscleFill('Pantorrillas')}
                stroke={getMuscleStroke('Pantorrillas')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Pantorrillas')}
              />
            </g>
          ) : (
            /* BACK VIEW */
            <g id="muscles-back">
              {/* Espalda Superior y Dorsales (Trapecio y Dorsal ancho) */}
              <path
                id="back-upper-traps"
                d="M 82 56 L 118 56 L 130 76 L 70 76 Z"
                fill={getMuscleFill('Espalda')}
                stroke={getMuscleStroke('Espalda')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Espalda')}
              />
              <path
                id="back-lats-left"
                d="M 70 78 C 64 96, 68 122, 84 136 C 88 116, 88 94, 84 78 Z"
                fill={getMuscleFill('Espalda')}
                stroke={getMuscleStroke('Espalda')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Espalda')}
              />
              <path
                id="back-lats-right"
                d="M 130 78 C 136 96, 132 122, 116 136 C 112 116, 112 94, 116 78 Z"
                fill={getMuscleFill('Espalda')}
                stroke={getMuscleStroke('Espalda')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Espalda')}
              />

              {/* Tríceps (Vista posterior) */}
              <path
                id="back-triceps-left"
                d="M 52 98 C 48 112, 50 126, 56 134 C 60 126, 62 110, 58 98 Z"
                fill={getMuscleFill('Tríceps')}
                stroke={getMuscleStroke('Tríceps')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Tríceps')}
              />
              <path
                id="back-triceps-right"
                d="M 148 98 C 152 112, 150 126, 144 134 C 140 126, 138 110, 142 98 Z"
                fill={getMuscleFill('Tríceps')}
                stroke={getMuscleStroke('Tríceps')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Tríceps')}
              />

              {/* Glúteos */}
              <path
                id="back-glute-left"
                d="M 76 150 C 72 168, 76 186, 96 188 C 98 174, 96 158, 92 150 Z"
                fill={getMuscleFill('Glúteos')}
                stroke={getMuscleStroke('Glúteos')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Glúteos')}
              />
              <path
                id="back-glute-right"
                d="M 124 150 C 128 168, 124 186, 104 188 C 102 174, 104 158, 108 150 Z"
                fill={getMuscleFill('Glúteos')}
                stroke={getMuscleStroke('Glúteos')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Glúteos')}
              />

              {/* Isquiotibiales (Femoral posterior) */}
              <path
                id="back-hamstrings-left"
                d="M 78 192 C 76 210, 78 230, 84 242 C 92 240, 96 220, 94 192 Z"
                fill={getMuscleFill('Isquiotibiales')}
                stroke={getMuscleStroke('Isquiotibiales')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Isquiotibiales')}
              />
              <path
                id="back-hamstrings-right"
                d="M 122 192 C 124 210, 122 230, 116 242 C 108 240, 104 220, 106 192 Z"
                fill={getMuscleFill('Isquiotibiales')}
                stroke={getMuscleStroke('Isquiotibiales')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Isquiotibiales')}
              />

              {/* Pantorrillas (Gastrocnemios posteriores) */}
              <path
                id="back-calves-left"
                d="M 80 252 C 74 270, 78 294, 82 304 C 88 304, 92 286, 88 252 Z"
                fill={getMuscleFill('Pantorrillas')}
                stroke={getMuscleStroke('Pantorrillas')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Pantorrillas')}
              />
              <path
                id="back-calves-right"
                d="M 120 252 C 126 270, 122 294, 118 304 C 112 304, 108 286, 112 252 Z"
                fill={getMuscleFill('Pantorrillas')}
                stroke={getMuscleStroke('Pantorrillas')}
                strokeWidth="1.5"
                className="cursor-pointer transition hover:opacity-80"
                onClick={() => handleMuscleClick('Pantorrillas')}
              />
            </g>
          )}
        </svg>
      </div>

      {/* Legend / Status indicator */}
      {recoveryStatusMap ? (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 mt-3 text-[11px] text-zinc-400">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span>Recuperado (&gt;48h)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span>En recuperación (&lt;48h)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <span>Necesita descanso</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-zinc-700 border border-zinc-500" />
            <span>Sin registros / descansado</span>
          </div>
        </div>
      ) : highlightedPrimary ? (
        <div className="flex items-center justify-center gap-4 mt-2 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--accent-primary)' }} />
            <span className="text-zinc-300 font-medium">{highlightedPrimary} (Principal)</span>
          </div>
          {highlightedSecondary.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border border-zinc-400" style={{ backgroundColor: 'var(--accent-soft)' }} />
              <span className="text-zinc-400">{highlightedSecondary.join(', ')}</span>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
