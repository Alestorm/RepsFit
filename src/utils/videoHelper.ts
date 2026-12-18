import { Exercise, VideoSearchPrefs } from '../types';

/**
 * Builds direct or search URL for technique video reference without any API keys or client scraping.
 */
export function getExerciseVideoUrl(exercise: Exercise, prefs?: VideoSearchPrefs): string {
  if (exercise.videoUrl && exercise.videoUrl.trim().length > 0) {
    return exercise.videoUrl.trim();
  }

  const baseName = exercise.nombre.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const isAdduction = exercise.grupoPrincipal === 'Aductores' || exercise.id.startsWith('aduccion-');
  const isAbduction = exercise.id.startsWith('abduccion-');

  const disambiguationTerm = isAdduction
    ? 'aductores cara interna cerrar piernas'
    : isAbduction
    ? 'gluteo medio abrir piernas'
    : '';

  const parts = [
    baseName,
    exercise.equipo,
    disambiguationTerm,
    'tecnica correcta',
    prefs?.preferShorts ? 'shorts' : '',
    prefs?.preferredChannel?.trim() || ''
  ].filter(Boolean);

  return `https://www.youtube.com/results?search_query=${encodeURIComponent(parts.join(' '))}`;
}

/**
 * Checks if the device is currently online to enable external video links.
 */
export function isOnline(): boolean {
  if (typeof navigator !== 'undefined' && 'onLine' in navigator) {
    return navigator.onLine;
  }
  return true;
}
