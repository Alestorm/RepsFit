export const KG_TO_LB = 2.20462;

/**
 * Converts internal canonical KG to display value based on user preference.
 */
export function formatWeight(kg: number, unit: 'kg' | 'lb'): string {
  if (unit === 'lb') {
    const lbValue = Math.round(kg * KG_TO_LB * 2) / 2; // Round to nearest 0.5 lb
    return `${lbValue} lb`;
  }
  const kgValue = Math.round(kg * 2) / 2; // Round to nearest 0.5 kg
  return `${kgValue} kg`;
}

/**
 * Converts a display weight value in chosen unit back into internal canonical KG.
 */
export function displayToCanonicalKg(value: number, unit: 'kg' | 'lb'): number {
  if (isNaN(value) || value <= 0) return 0;
  if (unit === 'lb') {
    return Math.round((value / KG_TO_LB) * 100) / 100;
  }
  return Math.round(value * 100) / 100;
}

/**
 * Gets number value formatted for numeric inputs.
 */
export function getDisplayWeightNumber(kg: number, unit: 'kg' | 'lb'): number {
  if (!kg || isNaN(kg)) return 0;
  if (unit === 'lb') {
    return Math.round(kg * KG_TO_LB * 10) / 10;
  }
  return Math.round(kg * 10) / 10;
}

/**
 * Estimates 1 Repetition Maximum (1RM) using the Brzycki Formula:
 * 1RM = Weight * (36 / (37 - Reps)) for reps <= 12, or Epley Formula for higher reps.
 */
export function estimate1RM(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0;
  if (reps === 1) return weightKg;
  if (reps <= 10) {
    return Math.round((weightKg * (36 / (37 - reps))) * 10) / 10;
  }
  // Epley formula for higher rep ranges
  return Math.round((weightKg * (1 + reps / 30)) * 10) / 10;
}
