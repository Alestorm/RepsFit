import React, { useState, useMemo } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Activity,
  Search,
  X,
  Layers,
  Check,
  Trash2
} from 'lucide-react';
import {
  WorkoutSession,
  Exercise,
  UserSettings,
  MuscleGroup
} from '../types';
import { ALL_MUSCLE_GROUPS } from '../utils/fatigueEngine';
import { matchesQueryTokens } from '../utils/searchHelper';
import { getWeekCalendarDays, getWeekRangeLabel, toLocalDateKey } from '../utils/weekCalendar';
import { Modal } from './Modal';
import { ClearProgressModal } from './ClearProgressModal';

interface HistoryProgressViewProps {
  sessions: WorkoutSession[];
  exerciseCatalog: Map<string, Exercise>;
  settings: UserSettings;
  onClearProgress: () => Promise<void>;
}

function getSessionCompletedEffectiveSets(session: WorkoutSession): number {
  return (
    session.seriesEfectivasTotales ??
    session.ejercicios.reduce(
      (sum, ex) => sum + ex.series.filter(s => s.tipoSerie === 'efectiva' && s.completada).length,
      0
    )
  );
}

export const HistoryProgressView: React.FC<HistoryProgressViewProps> = ({
  sessions,
  exerciseCatalog,
  settings,
  onClearProgress
}) => {
  const [selectedSession, setSelectedSession] = useState<WorkoutSession | null>(null);
  const [activeMetricTab, setActiveMetricTab] = useState<'volume' | 'sessions'>('volume');
  const [historySearch, setHistorySearch] = useState('');
  const [selectedSessionBarIdx, setSelectedSessionBarIdx] = useState<number | null>(null);
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => toLocalDateKey(new Date()));
  const [showClearModal, setShowClearModal] = useState(false);

  const completedSessions = useMemo(
    () =>
      sessions
        .filter(s => s.estado === 'completada')
        .sort((a, b) => (b.fechaFin || b.fechaInicio) - (a.fechaFin || a.fechaInicio)),
    [sessions]
  );

  // Completed effective sets per session (last 10 sessions)
  const sessionSetsHistory = useMemo(
    () =>
      [...completedSessions]
        .reverse()
        .slice(-10)
        .map(s => ({
          date: new Date(s.fechaFin || s.fechaInicio).toLocaleDateString('es-ES', {
            day: 'numeric',
            month: 'short'
          }),
          sets: getSessionCompletedEffectiveSets(s),
          exercisesCount: s.ejercicios.length,
          name: s.nombre
        })),
    [completedSessions]
  );

  const maxSessionSets = Math.max(1, ...sessionSetsHistory.map(d => d.sets));

  const activeSessionPoint =
    sessionSetsHistory.length > 0
      ? sessionSetsHistory[
          selectedSessionBarIdx !== null && selectedSessionBarIdx < sessionSetsHistory.length
            ? selectedSessionBarIdx
            : sessionSetsHistory.length - 1
        ]
      : null;

  // Weekly muscle volume distribution
  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const recentSessions = completedSessions.filter(s => (s.fechaFin || s.fechaInicio) >= sevenDaysAgo);

  const muscleVolumeArray = useMemo(() => {
    const muscleVolumeMap: Record<MuscleGroup, number> = {} as any;
    ALL_MUSCLE_GROUPS.forEach(m => (muscleVolumeMap[m] = 0));

    recentSessions.forEach(session => {
      session.ejercicios.forEach(exInstance => {
        const exercise = exerciseCatalog.get(exInstance.exerciseId);
        if (!exercise) return;
        const effectiveSets = exInstance.series.filter(s => s.tipoSerie === 'efectiva' && s.completada).length;
        if (effectiveSets === 0) return;

        muscleVolumeMap[exercise.grupoPrincipal] = (muscleVolumeMap[exercise.grupoPrincipal] || 0) + effectiveSets;
        exercise.gruposSecundarios.forEach(sec => {
          muscleVolumeMap[sec] = (muscleVolumeMap[sec] || 0) + effectiveSets * settings.secondaryMuscleWeight;
        });
      });
    });

    return Object.entries(muscleVolumeMap)
      .map(([muscle, sets]) => ({ muscle: muscle as MuscleGroup, sets }))
      .sort((a, b) => b.sets - a.sets);
  }, [recentSessions, exerciseCatalog, settings.secondaryMuscleWeight]);

  const maxMuscleSets = Math.max(1, ...muscleVolumeArray.map(m => m.sets));

  // Interactive Mon–Sun Weekly Calendar
  const referenceToday = useMemo(() => new Date(), []);
  const weekDays = useMemo(
    () => getWeekCalendarDays(completedSessions, referenceToday, weekOffset),
    [completedSessions, referenceToday, weekOffset]
  );
  const weekRangeLabel = useMemo(
    () => getWeekRangeLabel(referenceToday, weekOffset),
    [referenceToday, weekOffset]
  );
  const weekWorkoutsCount = useMemo(
    () => weekDays.reduce((sum, d) => sum + d.sessions.length, 0),
    [weekDays]
  );

  const activeCalendarDay = useMemo(() => {
    const exactMatch = weekDays.find(d => d.dateKey === selectedDayKey);
    if (exactMatch) return exactMatch;
    const todayInWeek = weekDays.find(d => d.isToday);
    if (todayInWeek) return todayInWeek;
    const firstTrained = weekDays.find(d => d.sessions.length > 0);
    return firstTrained || weekDays[0];
  }, [weekDays, selectedDayKey]);

  const handleChangeWeek = (delta: number) => {
    const nextOffset = Math.min(0, weekOffset + delta);
    setWeekOffset(nextOffset);
    const nextDays = getWeekCalendarDays(completedSessions, referenceToday, nextOffset);
    const preferred =
      nextDays.find(d => d.isToday) ||
      nextDays.find(d => d.sessions.length > 0) ||
      nextDays[0];
    if (preferred) {
      setSelectedDayKey(preferred.dateKey);
    }
  };

  // Filtered chronological sessions
  const filteredSessions = useMemo(() => {
    if (!historySearch.trim()) return completedSessions;
    return completedSessions.filter(s => {
      const exNames = s.ejercicios.map(e => exerciseCatalog.get(e.exerciseId)?.nombre || '');
      return matchesQueryTokens([s.nombre, s.modoIntensidad, s.notas || '', ...exNames], historySearch);
    });
  }, [completedSessions, historySearch, exerciseCatalog]);

  return (
    <div className="p-4 space-y-4 max-w-lg mx-auto pb-28 animate-fade-in">
      <div>
        <h2 className="text-lg font-black text-zinc-100">Progreso & Historial</h2>
        <p className="text-xs text-zinc-400">Calendario semanal, volumen y sesiones completadas</p>
      </div>

      {/* Interactive Weekly Calendar (Mon–Sun) */}
      <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
              Calendario de la Semana
            </span>
            <p className="text-xs font-bold text-zinc-100 mt-0.5 capitalize">
              {weekRangeLabel}{' '}
              <span className="font-normal text-zinc-400">
                • {weekWorkoutsCount} {weekWorkoutsCount === 1 ? 'rutina' : 'rutinas'}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              aria-label="Semana anterior"
              onClick={() => handleChangeWeek(-1)}
              className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 flex items-center justify-center transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Semana siguiente"
              disabled={weekOffset >= 0}
              onClick={() => handleChangeWeek(1)}
              className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 disabled:opacity-35 flex items-center justify-center transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 7 Days Grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map(day => {
            const hasWorkouts = day.sessions.length > 0;
            const isSelected = activeCalendarDay.dateKey === day.dateKey;

            return (
              <button
                key={day.dateKey}
                type="button"
                aria-label={`${day.weekdayShort} ${day.dayNum}: ${
                  hasWorkouts ? day.sessions.map(s => s.nombre).join(', ') : 'Sin entrenamientos'
                }`}
                onClick={() => setSelectedDayKey(day.dateKey)}
                className={`py-2 px-1 rounded-xl border flex flex-col items-center gap-1 transition ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-zinc-800/90 shadow-sm'
                    : hasWorkouts
                    ? 'border-emerald-800/60 bg-emerald-950/20 hover:border-emerald-700'
                    : 'border-zinc-800/80 bg-zinc-900/60 hover:border-zinc-700'
                }`}
              >
                <span
                  className={`text-[10px] font-bold uppercase ${
                    day.isToday ? 'text-[var(--accent-primary)]' : 'text-zinc-400'
                  }`}
                >
                  {day.weekdayShort}
                </span>
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black tabular-nums ${
                    hasWorkouts
                      ? ''
                      : day.isToday
                      ? 'border border-zinc-600 text-zinc-100'
                      : 'text-zinc-400'
                  }`}
                  style={
                    hasWorkouts
                      ? { backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }
                      : undefined
                  }
                >
                  {day.dayNum}
                </span>
                <span className="h-1.5 flex items-center justify-center">
                  {hasWorkouts ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  ) : (
                    <span className="w-1 h-1 rounded-full bg-zinc-700" />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Day Routines Detail */}
        <div className="pt-2.5 border-t border-zinc-800/80 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-zinc-300 capitalize">
              {activeCalendarDay.date.toLocaleDateString('es-ES', {
                weekday: 'long',
                day: 'numeric',
                month: 'short'
              })}
              {activeCalendarDay.isToday ? ' (Hoy)' : ''}
            </span>
            <span className="text-zinc-500">
              {activeCalendarDay.sessions.length > 0
                ? `${activeCalendarDay.sessions.length} ${
                    activeCalendarDay.sessions.length === 1 ? 'completada' : 'completadas'
                  }`
                : 'Día de descanso'}
            </span>
          </div>

          {activeCalendarDay.sessions.length === 0 ? (
            <p className="text-[11px] text-zinc-500 bg-zinc-900/60 border border-zinc-800/70 rounded-xl px-3 py-2.5">
              Sin rutinas completadas este día.
            </p>
          ) : (
            <div className="space-y-1.5">
              {activeCalendarDay.sessions.map(session => {
                const setsCount = getSessionCompletedEffectiveSets(session);
                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => setSelectedSession(session)}
                    className="w-full text-left px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 flex items-center justify-between gap-2 transition group"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-100 truncate group-hover:text-[var(--accent-primary)] transition">
                        {session.nombre}
                      </p>
                      <p className="text-[11px] text-zinc-400 tabular-nums">
                        {setsCount} {setsCount === 1 ? 'serie efectiva' : 'series efectivas'} • {session.ejercicios.length} {session.ejercicios.length === 1 ? 'ejercicio' : 'ejercicios'}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Metric Selector Tabs */}
      <div className="flex bg-[#18181B] border border-[#27272A] rounded-xl p-1 text-xs">
        <button
          type="button"
          onClick={() => setActiveMetricTab('volume')}
          className={`flex-1 py-2 rounded-lg font-bold transition text-center ${
            activeMetricTab === 'volume'
              ? 'bg-zinc-800 text-zinc-100 shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Volumen Semanal
        </button>
        <button
          type="button"
          onClick={() => setActiveMetricTab('sessions')}
          className={`flex-1 py-2 rounded-lg font-bold transition text-center ${
            activeMetricTab === 'sessions'
              ? 'bg-zinc-800 text-zinc-100 shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Series por Sesión
        </button>
      </div>

      {/* CHART CONTAINER */}
      <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-lg">
        {activeMetricTab === 'volume' && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-100">Series Efectivas Semanales</h3>
                <p className="text-[11px] text-zinc-400">
                  1.0 principal / {settings.secondaryMuscleWeight} secundario
                </p>
              </div>
              <Activity className="w-4 h-4 text-emerald-400" />
            </div>

            <div className="space-y-2 mt-2">
              {muscleVolumeArray.map(item => {
                const percent = Math.min(100, Math.round((item.sets / Math.max(1, maxMuscleSets)) * 100));
                return (
                  <div key={item.muscle} className="text-xs">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>{item.muscle}</span>
                      <span className="font-bold tabular-nums text-zinc-200">
                        {item.sets.toFixed(1)} series
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${percent}%`,
                          backgroundColor:
                            item.sets >= 10 ? '#10B981' : item.sets > 0 ? 'var(--accent-primary)' : '#3F3F46'
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeMetricTab === 'sessions' && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-100">Series Completadas por Sesión</h3>
                <p className="text-[11px] text-zinc-400">Toca una barra para ver el resumen</p>
              </div>
              <Layers className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            </div>

            {activeSessionPoint && (
              <div className="mb-3 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between text-xs">
                <span className="text-zinc-400 truncate pr-2">
                  {activeSessionPoint.date} • <strong className="text-zinc-200">{activeSessionPoint.name}</strong>
                </span>
                <span className="font-black tabular-nums shrink-0" style={{ color: 'var(--accent-primary)' }}>
                  {activeSessionPoint.sets} series
                </span>
              </div>
            )}

            {sessionSetsHistory.length === 0 ? (
              <p className="text-xs text-zinc-500 py-10 text-center">
                Completa tus primeros entrenamientos para visualizar tu evolución semanal.
              </p>
            ) : (
              <div className="h-44 flex items-end gap-2 pt-4 pb-2 px-1 border-b border-zinc-800">
                {sessionSetsHistory.map((item, idx) => {
                  const heightPercent = Math.max(12, Math.round((item.sets / maxSessionSets) * 100));
                  const isActive =
                    selectedSessionBarIdx !== null
                      ? selectedSessionBarIdx === idx
                      : idx === sessionSetsHistory.length - 1;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedSessionBarIdx(idx)}
                      aria-label={`${item.name} ${item.date}: ${item.sets} series`}
                      className="flex-1 flex flex-col items-center h-full justify-end group relative focus:outline-none"
                    >
                      <div
                        className="w-full max-w-[44px] mx-auto rounded-t-lg transition-all duration-300"
                        style={{
                          height: `${heightPercent}%`,
                          backgroundColor: 'var(--accent-primary)',
                          opacity: isActive ? 1 : 0.45
                        }}
                      />
                      <span
                        className={`text-[9px] mt-1 truncate max-w-full ${
                          isActive ? 'text-zinc-200 font-bold' : 'text-zinc-500'
                        }`}
                      >
                        {item.date}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Chronological Completed Workouts */}
      <div>
        <div className="flex items-center justify-between mb-2.5 px-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            Historial de Entrenamientos ({filteredSessions.length})
          </h3>
        </div>

        {completedSessions.length > 0 && (
          <div className="relative mb-3">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              enterKeyHint="search"
              placeholder="Buscar sesión o ejercicio realizado..."
              value={historySearch}
              onChange={e => setHistorySearch(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#18181B] border border-[#27272A] text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[var(--accent-primary)] transition"
            />
            {historySearch && (
              <button
                type="button"
                onClick={() => setHistorySearch('')}
                aria-label="Limpiar búsqueda de historial"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {completedSessions.length === 0 ? (
          <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-8 text-center text-zinc-500 text-xs">
            Aún no tienes entrenamientos completados registrados.
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-6 text-center text-zinc-500 text-xs">
            No se encontraron sesiones para "{historySearch}".
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredSessions.map(session => {
              const completedSetsCount = getSessionCompletedEffectiveSets(session);
              return (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => setSelectedSession(session)}
                  className="w-full text-left bg-[#18181B] border border-[#27272A] rounded-2xl p-4 hover:border-zinc-700 cursor-pointer transition flex items-center justify-between shadow-sm group"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-zinc-100 group-hover:text-[var(--accent-primary)] transition">
                        {session.nombre}
                      </span>
                      <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                        {session.modoIntensidad}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-1.5 text-xs text-zinc-400">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(session.fechaFin || session.fechaInicio).toLocaleDateString('es-ES', {
                          day: 'numeric',
                          month: 'short'
                        })}
                      </span>
                      <span>•</span>
                      <span className="tabular-nums font-semibold text-zinc-200">
                        {completedSetsCount} series
                      </span>
                      <span>•</span>
                      <span>{session.ejercicios.length} ejercicios</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:translate-x-1 transition shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* SESSION DETAIL MODAL */}
      <Modal
        isOpen={!!selectedSession}
        onClose={() => setSelectedSession(null)}
        title={selectedSession?.nombre || 'Detalle de Sesión'}
        subtitle={
          selectedSession
            ? new Date(selectedSession.fechaFin || selectedSession.fechaInicio).toLocaleDateString('es-ES', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric'
              })
            : undefined
        }
      >
        {selectedSession && (
          <div>
            {/* Quick stats in modal (without tonnage) */}
            <div className="grid grid-cols-3 gap-2 mb-4">
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 text-center">
                <span className="text-[10px] text-zinc-400 uppercase">Duración</span>
                <p className="text-sm font-bold text-zinc-100 mt-0.5 tabular-nums">
                  {selectedSession.duracionSegundos
                    ? `${Math.max(1, Math.round(selectedSession.duracionSegundos / 60))} min`
                    : '45 min'}
                </p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 text-center">
                <span className="text-[10px] text-zinc-400 uppercase">Series Ef.</span>
                <p className="text-sm font-bold text-zinc-100 mt-0.5 tabular-nums">
                  {getSessionCompletedEffectiveSets(selectedSession)}
                </p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 text-center">
                <span className="text-[10px] text-zinc-400 uppercase">Sensación</span>
                <p className="text-sm font-bold text-amber-400 mt-0.5">
                  {'★'.repeat(selectedSession.calificacionSensacion || 4)}
                </p>
              </div>
            </div>

            {/* Session Notes if any */}
            {selectedSession.notas && (
              <div className="mb-4 p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 text-xs text-zinc-300">
                <span className="font-bold text-zinc-200">Notas: </span>
                {selectedSession.notas}
              </div>
            )}

            {/* Exercises and sets completed */}
            <div className="space-y-3">
              {selectedSession.ejercicios.map((sessionEx, idx) => {
                const ex = exerciseCatalog.get(sessionEx.exerciseId);
                const completedSets = sessionEx.series.filter(s => s.completada);

                return (
                  <div key={idx} className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 text-xs">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-zinc-100">{ex?.nombre || 'Ejercicio'}</span>
                      <span className="text-[11px] text-zinc-400">{ex?.grupoPrincipal}</span>
                    </div>
                    {completedSets.length === 0 ? (
                      <p className="text-[11px] text-zinc-500">Sin series marcadas como completadas</p>
                    ) : (
                      <div className="space-y-1">
                        {completedSets.map((set, sIdx) => (
                          <div
                            key={sIdx}
                            className="flex items-center justify-between py-1 border-t border-zinc-800/60 text-zinc-300"
                          >
                            <span className="text-zinc-400 font-medium">
                              {set.tipoSerie === 'calentamiento' ? 'Calentamiento' : `Serie ${sIdx + 1}`}
                            </span>
                            <span className="font-semibold text-emerald-400 flex items-center gap-1 tabular-nums">
                              <Check className="w-3.5 h-3.5" />
                              {set.repeticiones > 0 ? `${set.repeticiones} reps • Listo` : 'Listo'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>
      {/* Clear All Progress Action (when sessions or history exist) */}
      {sessions.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowClearModal(true)}
            className="w-full h-11 rounded-2xl bg-red-950/35 border border-red-900/60 hover:bg-red-950/60 text-xs font-bold text-red-300 flex items-center justify-center gap-2 transition"
          >
            <Trash2 className="w-4 h-4" />
            Limpiar Progreso Total
          </button>
        </div>
      )}

      <ClearProgressModal
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        onConfirmClear={onClearProgress}
      />
    </div>
  );
};
