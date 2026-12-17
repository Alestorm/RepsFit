import { WorkoutSession } from '../types';

export interface WeekCalendarDay {
  dateKey: string;
  date: Date;
  weekdayShort: string;
  weekdayLetter: string;
  dayNum: number;
  isToday: boolean;
  sessions: WorkoutSession[];
}

const WEEKDAY_SHORT_MON_FIRST = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const WEEKDAY_LETTER_MON_FIRST = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the Monday 00:00:00 local Date for the week containing `referenceDate`, shifted by `weekOffset` weeks.
 */
export function getMondayOfWeek(referenceDate: Date = new Date(), weekOffset = 0): Date {
  const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const jsDay = d.getDay(); // 0 (Sun) .. 6 (Sat)
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  d.setDate(d.getDate() + diffToMonday + weekOffset * 7);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Builds the 7 days (Mon–Sun) of a week with all completed WorkoutSessions mapped to each day.
 */
export function getWeekCalendarDays(
  sessions: WorkoutSession[],
  referenceDate: Date = new Date(),
  weekOffset = 0
): WeekCalendarDay[] {
  const monday = getMondayOfWeek(referenceDate, weekOffset);
  const todayKey = toLocalDateKey(referenceDate);

  const sessionsByDay = new Map<string, WorkoutSession[]>();
  for (const s of sessions) {
    if (s.estado !== 'completada') continue;
    const d = new Date(s.fechaFin || s.fechaInicio);
    const key = toLocalDateKey(d);
    const list = sessionsByDay.get(key) || [];
    list.push(s);
    sessionsByDay.set(key, list);
  }

  // Sort each day's sessions newest first
  for (const list of sessionsByDay.values()) {
    list.sort((a, b) => (b.fechaFin || b.fechaInicio) - (a.fechaFin || a.fechaInicio));
  }

  const days: WeekCalendarDay[] = [];
  for (let i = 0; i < 7; i++) {
    const dayDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const key = toLocalDateKey(dayDate);
    days.push({
      dateKey: key,
      date: dayDate,
      weekdayShort: WEEKDAY_SHORT_MON_FIRST[i],
      weekdayLetter: WEEKDAY_LETTER_MON_FIRST[i],
      dayNum: dayDate.getDate(),
      isToday: key === todayKey,
      sessions: sessionsByDay.get(key) || []
    });
  }

  return days;
}

export function getWeekRangeLabel(referenceDate: Date = new Date(), weekOffset = 0): string {
  if (weekOffset === 0) return 'Esta semana';
  const monday = getMondayOfWeek(referenceDate, weekOffset);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const fmt = (d: Date) =>
    d.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'short'
    });
  return `${fmt(monday)} – ${fmt(sunday)}`;
}
