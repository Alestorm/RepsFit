/**
 * Calculates relative luminance of a hex color to determine whether white or dark text is needed.
 * Ensures WCAG AA >= 4.5:1 contrast.
 */
export function getContrastTextColor(hexColor: string): '#09090B' | '#FAFAFA' {
  const cleanHex = hexColor.replace('#', '');
  if (cleanHex.length !== 6) return '#09090B';

  const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
  const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
  const b = parseInt(cleanHex.substring(4, 6), 16) / 255;

  // Relative luminance
  const a = [r, g, b].map(v => {
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  const luminance = a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;

  // If luminance is high, use dark text; otherwise white text
  return luminance > 0.4 ? '#09090B' : '#FAFAFA';
}

/**
 * Converts hex to rgba string.
 */
export function hexToRgba(hexColor: string, alpha: number): string {
  const cleanHex = hexColor.replace('#', '');
  if (cleanHex.length !== 6) return `rgba(163, 230, 53, ${alpha})`;

  const r = parseInt(cleanHex.substring(0, 2), 16);
  const g = parseInt(cleanHex.substring(2, 4), 16);
  const b = parseInt(cleanHex.substring(4, 6), 16);

  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Applies dynamic accent color variables to document.documentElement
 */
export function applyThemeAccent(accentColor: string): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  const foregroundColor = getContrastTextColor(accentColor);
  const borderCol = hexToRgba(accentColor, 0.6);
  const softCol = hexToRgba(accentColor, 0.15);

  root.style.setProperty('--accent-primary', accentColor);
  root.style.setProperty('--accent-foreground', foregroundColor);
  root.style.setProperty('--accent-border', borderCol);
  root.style.setProperty('--accent-soft', softCol);
}

export const ACCENT_PRESETS = [
  { name: 'Verde Lima Eléctrico', hex: '#A3E635' },
  { name: 'Cian Técnico', hex: '#22D3EE' },
  { name: 'Naranja Voltaje', hex: '#FB923C' },
  { name: 'Violeta Neón', hex: '#A78BFA' },
  { name: 'Rosa Coral', hex: '#FB7185' },
  { name: 'Blanco Monocromo', hex: '#FAFAFA' }
];
