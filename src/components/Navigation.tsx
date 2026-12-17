import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Dumbbell,
  History,
  Search,
  Settings,
  Flame,
  WifiOff,
  Play
} from 'lucide-react';
import { WorkoutSession } from '../types';

export type ActiveTab = 'dashboard' | 'routines' | 'history' | 'catalog' | 'settings' | 'active_workout';

interface NavigationProps {
  currentTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  activeSession: WorkoutSession | null;
  activeTimerSeconds?: number;
}

export const Navigation: React.FC<NavigationProps> = ({
  currentTab,
  onTabChange,
  activeSession,
  activeTimerSeconds = 0
}) => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const navItems = [
    { id: 'dashboard', label: 'Inicio', icon: LayoutDashboard },
    { id: 'routines', label: 'Rutinas', icon: Dumbbell },
    { id: 'history', label: 'Progreso', icon: History },
    { id: 'catalog', label: 'Ejercicios', icon: Search },
    { id: 'settings', label: 'Ajustes', icon: Settings },
  ] as const;

  return (
    <>
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#09090B]/90 backdrop-blur-md border-b border-[#27272A] px-4 py-3 flex items-center justify-between safe-pt">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm tracking-wider"
               style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}>
            RF
          </div>
          <div>
            <h1 className="text-sm font-bold text-zinc-100 flex items-center gap-1.5 leading-none">
              RepsFit
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase tracking-wider"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}>
                PWA
              </span>
            </h1>
            <p className="text-[10px] text-zinc-400 mt-0.5">Gym Tracker</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isOnline && (
            <div className="flex items-center gap-1 text-[11px] font-medium text-amber-400 bg-amber-950/40 border border-amber-800/60 px-2 py-0.5 rounded-full">
              <WifiOff className="w-3 h-3 animate-pulse" />
              <span>Offline</span>
            </div>
          )}

          {activeSession && currentTab !== 'active_workout' && (
            <button
              type="button"
              onClick={() => onTabChange('active_workout')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shadow-md transition active:scale-95"
              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
            >
              <Flame className="w-3.5 h-3.5 fill-current" />
              <span>Entrenando</span>
              {activeTimerSeconds > 0 && (
                <span className="ml-0.5 opacity-90 tabular-nums">({activeTimerSeconds}s)</span>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Floating Active Workout Pill (when browsing other tabs during an active session) */}
      {activeSession && currentTab !== 'active_workout' && (
        <div className="fixed bottom-20 left-0 right-0 z-20 px-4 pointer-events-none animate-slide-up">
          <div className="max-w-md mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={() => onTabChange('active_workout')}
              className="w-full text-left flex items-center justify-between p-3 rounded-2xl bg-[#18181B]/95 backdrop-blur-md border border-[#27272A] shadow-2xl hover:border-zinc-600 transition"
            >
              <div className="flex items-center gap-3 min-w-0 pr-2">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0"
                     style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}>
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-zinc-100 flex items-center gap-1.5 truncate">
                    <span className="truncate">{activeSession.nombre}</span>
                    {activeTimerSeconds > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-[var(--accent-primary)] tabular-nums shrink-0">
                        Descanso {activeTimerSeconds}s
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-zinc-400">Toca para volver a la sesión en curso</p>
                </div>
              </div>
              <span className="text-xs font-bold px-3 py-1.5 rounded-lg shrink-0"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}>
                Continuar &rarr;
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Bottom Mobile Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-[#09090B]/95 backdrop-blur-lg border-t border-[#27272A] safe-pb">
        <div className="max-w-md mx-auto grid grid-cols-5 h-16">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id as ActiveTab)}
                className={`flex flex-col items-center justify-center gap-1 py-1 transition-all ${
                  isActive ? 'scale-105' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <div
                  className="p-1 rounded-lg transition"
                  style={{
                    color: isActive ? 'var(--accent-primary)' : 'currentColor',
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent'
                  }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span
                  className="text-[10px] font-semibold transition"
                  style={{ color: isActive ? 'var(--accent-primary)' : 'currentColor' }}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
