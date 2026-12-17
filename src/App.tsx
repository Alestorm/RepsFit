import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  WorkoutTemplate,
  WorkoutSession,
  Exercise,
  ReadinessCheck,
  UserSettings,
  IntensityMode,
  CURRENT_SCHEMA_VERSION
} from './types';
import {
  db,
  initializeDatabase,
  DEFAULT_SETTINGS,
  clearAllProgress
} from './db/db';
import { applyThemeAccent } from './utils/themeHelper';
import { buildWorkoutSessionFromTemplate } from './utils/intensityEngine';
import {
  computeMuscleRecoveryStatus,
  evaluateDeloadRecommendation
} from './utils/fatigueEngine';
import {
  playTimerCompletionTone,
  triggerHapticFeedback,
  unlockAudioContext
} from './utils/audioAlert';
import { Navigation, ActiveTab } from './components/Navigation';
import { DashboardView } from './components/DashboardView';
import { RoutinesView } from './components/RoutinesView';
import { ActiveWorkoutView } from './components/ActiveWorkoutView';
import { HistoryProgressView } from './components/HistoryProgressView';
import { ExercisesCatalogView } from './components/ExercisesCatalogView';
import { SettingsView } from './components/SettingsView';
import { ReadinessModal } from './components/ReadinessModal';

const REST_TIMER_STORAGE_KEY = 'pulsefit_rest_end_time';

export default function App() {
  const [currentTab, setCurrentTab] = useState<ActiveTab>('dashboard');
  const [isLoading, setIsLoading] = useState(true);

  // Database Data States
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [readinessHistory, setReadinessHistory] = useState<ReadinessCheck[]>([]);

  // Active workout session
  const [activeSession, setActiveSession] = useState<WorkoutSession | null>(null);

  // Lifted Persistent Rest Timer (survives tab switches)
  const [restEndTime, setRestEndTime] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const saved = window.localStorage.getItem(REST_TIMER_STORAGE_KEY);
    if (!saved) return null;
    const parsed = Number(saved);
    return Number.isFinite(parsed) && parsed > Date.now() ? parsed : null;
  });
  const [restRemainingSeconds, setRestRemainingSeconds] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    const saved = window.localStorage.getItem(REST_TIMER_STORAGE_KEY);
    if (!saved) return 0;
    const parsed = Number(saved);
    return Number.isFinite(parsed) && parsed > Date.now()
      ? Math.ceil((parsed - Date.now()) / 1000)
      : 0;
  });
  const [timerAlertActive, setTimerAlertActive] = useState<boolean>(false);

  // Daily physical check-in modal
  const [showReadinessModal, setShowReadinessModal] = useState(false);

  // 1. Initial database load & Service worker registration
  const loadAllData = useCallback(async () => {
    try {
      await initializeDatabase();

      const userSet = (await db.userSettings.get('current')) || DEFAULT_SETTINGS;
      setSettings(userSet);
      applyThemeAccent(userSet.accentColor);

      const allExercises = await db.exercises.toArray();
      setExercises(allExercises);

      const allTemplates = await db.templates.toArray();
      setTemplates(allTemplates);

      const allSessions = await db.sessions.toArray();
      setSessions(allSessions);

      // Check if there is an in-progress session
      const inProgress = allSessions.find(s => s.estado === 'en_progreso');
      setActiveSession(inProgress || null);

      const allReadiness = await db.readiness.toArray();
      setReadinessHistory(allReadiness);
    } catch (err) {
      console.error('Error loading data from IndexedDB:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();

    // Register service worker for offline-first PWA caching
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignored in dev / preview if unneeded
      });
    }
  }, [loadAllData]);

  // Persistent rest timer countdown effect
  useEffect(() => {
    if (restEndTime === null) {
      setRestRemainingSeconds(0);
      return;
    }

    const tick = () => {
      const remaining = Math.ceil((restEndTime - Date.now()) / 1000);
      if (remaining <= 0) {
        setRestEndTime(null);
        setRestRemainingSeconds(0);
        setTimerAlertActive(true);
        try {
          window.localStorage.removeItem(REST_TIMER_STORAGE_KEY);
        } catch {
          // ignore
        }
        if (settings.soundEnabled) playTimerCompletionTone();
        if (settings.vibrationEnabled) triggerHapticFeedback();
      } else {
        setRestRemainingSeconds(remaining);
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [restEndTime, settings.soundEnabled, settings.vibrationEnabled]);

  // Auto-dismiss rest completion flash after 6 seconds
  useEffect(() => {
    if (!timerAlertActive) return;
    const timeout = setTimeout(() => {
      setTimerAlertActive(false);
    }, 6000);
    return () => clearTimeout(timeout);
  }, [timerAlertActive]);

  const handleStartRestTimer = useCallback((seconds: number) => {
    unlockAudioContext();
    const safeSeconds = Math.max(5, Math.round(seconds));
    const targetEnd = Date.now() + safeSeconds * 1000;
    setTimerAlertActive(false);
    setRestEndTime(targetEnd);
    setRestRemainingSeconds(safeSeconds);
    try {
      window.localStorage.setItem(REST_TIMER_STORAGE_KEY, String(targetEnd));
    } catch {
      // ignore
    }
  }, []);

  const handleAdjustRestTimer = useCallback((deltaSeconds: number) => {
    setRestEndTime(prev => {
      if (prev === null) {
        if (deltaSeconds <= 0) return null;
        const targetEnd = Date.now() + deltaSeconds * 1000;
        try {
          window.localStorage.setItem(REST_TIMER_STORAGE_KEY, String(targetEnd));
        } catch {
          // ignore
        }
        return targetEnd;
      }
      const next = prev + deltaSeconds * 1000;
      if (next <= Date.now()) {
        try {
          window.localStorage.removeItem(REST_TIMER_STORAGE_KEY);
        } catch {
          // ignore
        }
        return null;
      }
      try {
        window.localStorage.setItem(REST_TIMER_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleStopRestTimer = useCallback(() => {
    setRestEndTime(null);
    setRestRemainingSeconds(0);
    setTimerAlertActive(false);
    try {
      window.localStorage.removeItem(REST_TIMER_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Catalog Map for fast O(1) lookups
  const exerciseCatalog = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of exercises) {
      map.set(ex.id, ex);
    }
    return map;
  }, [exercises]);

  // Inline Historical Sets Map (Last completed working set for each exercise)
  const historicalSetsMap = useMemo(() => {
    const map = new Map<string, { weightKg: number; reps: number; rir?: number }>();
    const completed = sessions
      .filter(s => s.estado === 'completada')
      .sort((a, b) => (b.fechaFin || b.fechaInicio) - (a.fechaFin || a.fechaInicio));

    for (const session of completed) {
      for (const exInstance of session.ejercicios) {
        if (!map.has(exInstance.exerciseId)) {
          const completedEffectiveSets = exInstance.series.filter(
            s => s.tipoSerie === 'efectiva' && s.completada && s.pesoKg > 0
          );
          if (completedEffectiveSets.length > 0) {
            const bestSet = completedEffectiveSets[completedEffectiveSets.length - 1];
            map.set(exInstance.exerciseId, {
              weightKg: bestSet.pesoKg,
              reps: bestSet.repeticiones,
              rir: bestSet.rir
            });
          }
        }
      }
    }
    return map;
  }, [sessions]);

  // Latest readiness check sorted chronologically by ISO date
  const latestReadiness = useMemo(() => {
    if (readinessHistory.length === 0) return null;
    const sorted = [...readinessHistory].sort((a, b) => b.fecha.localeCompare(a.fecha));
    return sorted[0];
  }, [readinessHistory]);

  // Real-time muscle recovery calculation
  const recoveryMap = useMemo(() => {
    return computeMuscleRecoveryStatus(
      sessions,
      latestReadiness,
      exerciseCatalog,
      settings.secondaryMuscleWeight
    );
  }, [sessions, latestReadiness, exerciseCatalog, settings.secondaryMuscleWeight]);

  // Deload alert recommendation
  const deloadAlert = useMemo(() => {
    return evaluateDeloadRecommendation(sessions, readinessHistory);
  }, [sessions, readinessHistory]);

  // --- ACTIONS ---

  const handleStartSession = async (
    template: WorkoutTemplate,
    mode: IntensityMode,
    selectedOptionalIds: string[] = []
  ) => {
    handleStopRestTimer();
    const staleInProgressIds = sessions.filter(s => s.estado === 'en_progreso').map(s => s.id);
    for (const staleId of staleInProgressIds) {
      await db.sessions.delete(staleId);
    }

    const newSession = buildWorkoutSessionFromTemplate(
      template,
      mode,
      exerciseCatalog,
      historicalSetsMap,
      { selectedOptionalIds }
    );
    await db.sessions.put(newSession);
    setActiveSession(newSession);
    setSessions(prev => [
      ...prev.filter(s => s.id !== newSession.id && s.estado !== 'en_progreso'),
      newSession
    ]);
    setCurrentTab('active_workout');
  };

  const handleUpdateActiveSession = async (updated: WorkoutSession) => {
    setActiveSession(updated);
    await db.sessions.put(updated);
    setSessions(prev => prev.map(s => (s.id === updated.id ? updated : s)));
  };

  const handleFinishActiveSession = async (finished: WorkoutSession) => {
    handleStopRestTimer();
    await db.sessions.put(finished);
    setActiveSession(null);
    setSessions(prev => prev.map(s => (s.id === finished.id ? finished : s)));
    setCurrentTab('dashboard');
  };

  const handleCancelActiveSession = async () => {
    if (!activeSession) return;
    handleStopRestTimer();
    await db.sessions.delete(activeSession.id);
    setActiveSession(null);
    setSessions(prev => prev.filter(s => s.id !== activeSession.id));
    setCurrentTab('routines');
  };

  const handleSaveTemplate = async (template: WorkoutTemplate) => {
    await db.templates.put(template);
    setTemplates(prev => {
      const filtered = prev.filter(t => t.id !== template.id);
      return [template, ...filtered];
    });
  };

  const handleDeleteTemplate = async (templateId: string) => {
    await db.templates.delete(templateId);
    setTemplates(prev => prev.filter(t => t.id !== templateId));
  };

  const handleSaveExercise = async (exercise: Exercise) => {
    await db.exercises.put(exercise);
    setExercises(prev => [...prev.filter(e => e.id !== exercise.id), exercise]);
  };

  const handleSaveReadiness = async (check: ReadinessCheck) => {
    await db.readiness.put(check);
    setReadinessHistory(prev => [...prev.filter(r => r.fecha !== check.fecha), check]);
  };

  const handleUpdateSettings = async (newSettings: UserSettings) => {
    setSettings(newSettings);
    applyThemeAccent(newSettings.accentColor);
    await db.userSettings.put(newSettings);
  };

  const handleClearAllProgress = useCallback(async () => {
    handleStopRestTimer();
    await clearAllProgress();
    await loadAllData();
  }, [handleStopRestTimer, loadAllData]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#09090B] text-zinc-100 p-4">
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-xl mb-3 animate-pulse"
          style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
        >
          PF
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">Iniciando PulseFit...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col font-sans selection:bg-[var(--accent-primary)] selection:text-black">
      {/* Top Header & Mobile Nav */}
      <Navigation
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        activeSession={activeSession}
        activeTimerSeconds={restRemainingSeconds}
      />

      {/* Main Content Area */}
      <main key={currentTab} className="flex-1 w-full max-w-md mx-auto">
        {currentTab === 'dashboard' && (
          <DashboardView
            templates={templates}
            sessions={sessions}
            latestReadiness={latestReadiness}
            recoveryMap={recoveryMap}
            deloadAlert={deloadAlert}
            settings={settings}
            onStartRoutine={t => handleStartSession(t, 'normal')}
            onOpenReadiness={() => setShowReadinessModal(true)}
            onNavigateTab={setCurrentTab}
          />
        )}

        {currentTab === 'routines' && (
          <RoutinesView
            templates={templates}
            exerciseCatalog={exerciseCatalog}
            recoveryMap={recoveryMap}
            onStartSession={handleStartSession}
            onSaveTemplate={handleSaveTemplate}
            onDeleteTemplate={handleDeleteTemplate}
          />
        )}

        {currentTab === 'active_workout' && activeSession && (
          <ActiveWorkoutView
            session={activeSession}
            template={templates.find(t => t.id === activeSession.templateId)}
            exerciseCatalog={exerciseCatalog}
            settings={settings}
            latestReadiness={latestReadiness}
            historicalSetsMap={historicalSetsMap}
            restRemainingSeconds={restRemainingSeconds}
            timerAlertActive={timerAlertActive}
            onStartRestTimer={handleStartRestTimer}
            onAdjustRestTimer={handleAdjustRestTimer}
            onStopRestTimer={handleStopRestTimer}
            onUpdateSession={handleUpdateActiveSession}
            onFinishSession={handleFinishActiveSession}
            onCancelSession={handleCancelActiveSession}
          />
        )}

        {currentTab === 'history' && (
          <HistoryProgressView
            sessions={sessions}
            exerciseCatalog={exerciseCatalog}
            settings={settings}
            onClearProgress={handleClearAllProgress}
          />
        )}

        {currentTab === 'catalog' && (
          <ExercisesCatalogView
            exercises={exercises}
            videoSearchPrefs={settings.videoSearchPrefs}
            onSaveExercise={handleSaveExercise}
          />
        )}

        {currentTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onDataReload={loadAllData}
            onClearProgress={handleClearAllProgress}
          />
        )}
      </main>

      {/* Daily Physical Readiness Modal */}
      <ReadinessModal
        isOpen={showReadinessModal}
        onClose={() => setShowReadinessModal(false)}
        onSave={handleSaveReadiness}
        initialCheck={latestReadiness}
      />
    </div>
  );
}
