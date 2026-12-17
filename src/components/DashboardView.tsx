import React, { useState, useMemo } from 'react';
import {
  Flame,
  Calendar,
  Activity,
  AlertTriangle,
  ChevronRight,
  Layers,
  HeartPulse,
  Award,
  X,
  Check
} from 'lucide-react';
import {
  WorkoutTemplate,
  WorkoutSession,
  ReadinessCheck,
  MuscleRecoveryStatus,
  MuscleGroup,
  UserSettings,
  FatigueAlert
} from '../types';
import { AnatomyMap } from './AnatomyMap';
import { PWAInstallBanner } from './PWAInstallBanner';
import { getWeekCalendarDays } from '../utils/weekCalendar';
import type { ActiveTab } from './Navigation';

interface DashboardViewProps {
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  latestReadiness: ReadinessCheck | null;
  recoveryMap: Map<MuscleGroup, MuscleRecoveryStatus>;
  deloadAlert: FatigueAlert | null;
  settings: UserSettings;
  onStartRoutine: (template: WorkoutTemplate) => void;
  onOpenReadiness: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  templates,
  sessions,
  latestReadiness,
  recoveryMap,
  deloadAlert,
  onStartRoutine,
  onOpenReadiness,
  onNavigateTab
}) => {
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);

  const completedSessions = useMemo(
    () =>
      sessions
        .filter(s => s.estado === 'completada')
        .sort((a, b) => (b.fechaFin || b.fechaInicio) - (a.fechaFin || a.fechaInicio)),
    [sessions]
  );
  const lastSession = completedSessions.length > 0 ? completedSessions[0] : null;

  // Calculate 7-day stats (without tonnage/1RM noise)
  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const sessionsThisWeek = completedSessions.filter(s => (s.fechaFin || s.fechaInicio) >= sevenDaysAgo);
  const weeklyEffectiveSets = sessionsThisWeek.reduce((sum, s) => {
    const setsInSession =
      s.seriesEfectivasTotales ??
      s.ejercicios.reduce(
        (exSum, ex) => exSum + ex.series.filter(set => set.tipoSerie === 'efectiva' && set.completada).length,
        0
      );
    return sum + setsInSession;
  }, 0);

  // Current week Mon–Sun calendar
  const currentWeekDays = getWeekCalendarDays(completedSessions, new Date(now), 0);

  // Top worked muscles this week
  const recoveryArray = Array.from(recoveryMap.values());
  const activeMusclesThisWeek = recoveryArray
    .filter(m => m.effectiveSetsLast7Days > 0)
    .sort((a, b) => b.effectiveSetsLast7Days - a.effectiveSetsLast7Days);

  const selectedMuscleStatus = selectedMuscle ? recoveryMap.get(selectedMuscle) : undefined;

  const getStatusLabel = (status: MuscleRecoveryStatus['status']) => {
    if (status === 'agujetas_altas') return { text: 'Necesita descanso', color: 'text-red-400', bg: 'bg-red-950/50 border-red-800/50' };
    if (status === 'en_recuperacion') return { text: 'En recuperación (<48h)', color: 'text-amber-400', bg: 'bg-amber-950/50 border-amber-800/50' };
    if (status === 'sin_entrenar') return { text: 'Sin registros / descansado', color: 'text-zinc-300', bg: 'bg-zinc-900 border-zinc-700' };
    return { text: 'Recuperado', color: 'text-emerald-400', bg: 'bg-emerald-950/50 border-emerald-800/50' };
  };

  const getSessionEffectiveSets = (session: WorkoutSession) =>
    session.seriesEfectivasTotales ??
    session.ejercicios.reduce(
      (sum, ex) => sum + ex.series.filter(set => set.tipoSerie === 'efectiva' && set.completada).length,
      0
    );

  return (
    <div className="p-4 space-y-4 max-w-lg mx-auto pb-24 animate-fade-in">
      {/* PWA Install Notification */}
      <PWAInstallBanner />

      {/* Deload or Critical Recovery Banner */}
      {deloadAlert && (
        <div className="p-4 bg-red-950/40 border border-red-800/80 rounded-2xl flex items-start gap-3 shadow-lg">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h3 className="text-xs font-bold text-red-200">{deloadAlert.titulo}</h3>
            <p className="text-[11px] text-red-300/90 mt-0.5 leading-relaxed">{deloadAlert.mensaje}</p>
          </div>
        </div>
      )}

      {/* Quick Start Hero Card */}
      <div className="relative overflow-hidden rounded-3xl bg-[#18181B] border border-[#27272A] p-5 shadow-xl">
        <div
          className="absolute top-0 right-0 -mr-6 -mt-6 w-32 h-32 rounded-full blur-3xl opacity-20"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        />

        <div className="relative z-10">
          <div className="flex items-center justify-between mb-3">
            <span
              className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
            >
              Sesión Recomendada
            </span>
            <span className="text-xs text-zinc-400 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              {new Date().toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}
            </span>
          </div>

          <h2 className="text-lg font-black text-zinc-50 mb-1">
            {templates.length > 0 ? templates[0].nombre : 'Rutina Base'}
          </h2>
          <p className="text-xs text-zinc-400 mb-4 line-clamp-2">
            {templates.length > 0 && (templates[0].notaPrincipiante || templates[0].descripcion)
              ? templates[0].notaPrincipiante || templates[0].descripcion
              : 'Rutina guiada paso a paso con alternativas listas en cada ejercicio.'}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => templates.length > 0 && onStartRoutine(templates[0])}
              disabled={templates.length === 0}
              className="flex-1 h-12 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition active:scale-[0.98] disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
            >
              <Flame className="w-4 h-4 fill-current" />
              Comenzar Entrenamiento
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('routines')}
              className="h-12 px-4 rounded-xl font-medium text-xs bg-zinc-800 text-zinc-200 hover:bg-zinc-700 transition"
            >
              Elegir otra
            </button>
          </div>
        </div>
      </div>

      {/* Daily Physical Readiness Status */}
      <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-950/50 border border-emerald-800/40 flex items-center justify-center text-emerald-400 shrink-0">
            <HeartPulse className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-zinc-200">Chequeo Físico de Hoy</p>
            <p className="text-[11px] text-zinc-400">
              {latestReadiness
                ? `Energía: ${latestReadiness.nivelEnergia}/5 • ${Object.keys(latestReadiness.agujetas).length} molestias reportadas`
                : 'No registrado hoy'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenReadiness}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-800 text-zinc-200 hover:bg-zinc-700 transition shrink-0"
        >
          {latestReadiness ? 'Editar' : 'Registrar'}
        </button>
      </div>

      {/* Current Week Calendar Strip */}
      <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            Mi Semana
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab('history')}
            className="text-[11px] font-medium flex items-center gap-0.5 text-zinc-400 hover:text-zinc-200"
          >
            Ver calendario <ChevronRight className="w-3 h-3" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {currentWeekDays.map(day => {
            const done = day.sessions.length > 0;
            const firstSession = day.sessions[0];
            const matchedTemplate = firstSession
              ? templates.find(t => t.id === firstSession.templateId)
              : undefined;
            const shortTag = matchedTemplate?.categoria
              ? matchedTemplate.categoria === 'Personalizada'
                ? 'Rutina'
                : matchedTemplate.categoria
              : 'Hecho';
            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => onNavigateTab('history')}
                title={done ? `${day.weekdayShort}: ${day.sessions.map(s => s.nombre).join(', ')}` : `${day.weekdayShort}: Descanso`}
                className={`py-2 px-0.5 rounded-xl border flex flex-col items-center gap-1 transition ${
                  done
                    ? 'border-emerald-800/60 bg-emerald-950/20'
                    : day.isToday
                    ? 'border-zinc-600 bg-zinc-900'
                    : 'border-zinc-800/80 bg-zinc-900/50'
                }`}
              >
                <span
                  className={`text-[10px] font-bold ${
                    day.isToday ? 'text-[var(--accent-primary)]' : 'text-zinc-400'
                  }`}
                >
                  {day.weekdayLetter}
                </span>
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black tabular-nums ${
                    done ? '' : 'text-zinc-400'
                  }`}
                  style={
                    done
                      ? { backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }
                      : undefined
                  }
                >
                  {done ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : day.dayNum}
                </div>
                <span className="text-[9px] text-zinc-300 font-medium truncate max-w-full leading-tight">
                  {done ? shortTag : '—'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 7-Day Stats Overview */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-zinc-400 mb-2">
            <span className="text-[11px] font-medium">Sesiones (7d)</span>
            <Activity className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-black text-zinc-50 tabular-nums">
            {sessionsThisWeek.length}
          </p>
          <span className="text-[10px] text-zinc-500">entrenamientos completados</span>
        </div>

        <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-zinc-400 mb-2">
            <span className="text-[11px] font-medium">Series efectivas (7d)</span>
            <Layers className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          </div>
          <p className="text-2xl font-black text-zinc-50 tabular-nums">
            {weeklyEffectiveSets}
          </p>
          <span className="text-[10px] text-zinc-500">
            {activeMusclesThisWeek.length} {activeMusclesThisWeek.length === 1 ? 'grupo trabajado' : 'grupos trabajados'}
          </span>
        </div>
      </div>

      {/* Anatomical Muscle Recovery Map */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2 px-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            Recuperación Muscular
          </h3>
          <span className="text-[11px] text-zinc-500 shrink-0">Toca un músculo</span>
        </div>
        <AnatomyMap
          recoveryStatusMap={recoveryMap}
          selectedMuscle={selectedMuscle}
          onSelectMuscle={m => setSelectedMuscle(prev => (prev === m ? null : m))}
        />

        {/* Interactive Muscle Detail Pill */}
        {selectedMuscleStatus && (
          <div className="mt-2.5 bg-[#18181B] border border-[#27272A] rounded-2xl p-3.5 flex items-center justify-between gap-3 animate-fade-in">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-zinc-100">{selectedMuscleStatus.muscle}</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    getStatusLabel(selectedMuscleStatus.status).bg
                  } ${getStatusLabel(selectedMuscleStatus.status).color}`}
                >
                  {getStatusLabel(selectedMuscleStatus.status).text}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-1 tabular-nums">
                {selectedMuscleStatus.effectiveSetsLast7Days.toFixed(1)} series efectivas (7d)
                {selectedMuscleStatus.hoursSinceTrained !== undefined
                  ? ` • Último estímulo hace ${selectedMuscleStatus.hoursSinceTrained}h`
                  : ' • Sin entrenamiento reciente'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMuscle(null)}
              aria-label="Cerrar detalle de músculo"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Weekly Muscle Volume Breakdown */}
      <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-md">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-zinc-200">Series Efectivas Esta Semana</h3>
          <button
            type="button"
            onClick={() => onNavigateTab('history')}
            className="text-[11px] font-medium flex items-center gap-0.5 text-zinc-400 hover:text-zinc-200"
          >
            Ver gráficas <ChevronRight className="w-3 h-3" />
          </button>
        </div>

        {activeMusclesThisWeek.length === 0 ? (
          <p className="text-xs text-zinc-500 py-3 text-center">
            Aún no has completado entrenamientos en los últimos 7 días.
          </p>
        ) : (
          <div className="space-y-2.5">
            {activeMusclesThisWeek.slice(0, 5).map(item => {
              const sets = item.effectiveSetsLast7Days;
              const percent = Math.min(100, Math.round((sets / 16) * 100));
              return (
                <div key={item.muscle} className="text-xs">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span className="font-medium">{item.muscle}</span>
                    <span className="text-zinc-400 tabular-nums">{sets.toFixed(1)} series</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${percent}%`,
                        backgroundColor: 'var(--accent-primary)'
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Last Completed Workout Card */}
      {lastSession && (
        <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              Último Entrenamiento
            </span>
            <span className="text-[11px] text-zinc-500">
              {new Date(lastSession.fechaFin || lastSession.fechaInicio).toLocaleDateString('es-ES', {
                day: 'numeric',
                month: 'short'
              })}
            </span>
          </div>
          <h4 className="text-sm font-bold text-zinc-100">{lastSession.nombre}</h4>
          <div className="flex items-center gap-4 mt-2 text-xs text-zinc-400">
            <span>{lastSession.ejercicios.length} ejercicios</span>
            <span>•</span>
            <span>{lastSession.duracionSegundos ? `${Math.round(lastSession.duracionSegundos / 60)} min` : '45 min'}</span>
            <span>•</span>
            <span className="tabular-nums font-semibold text-zinc-200">
              {getSessionEffectiveSets(lastSession)} series
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
