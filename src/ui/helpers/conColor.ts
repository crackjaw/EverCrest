import type { ConColor } from '@/data/types';

export function calculateConColor(mobLevel: number, playerLevel: number): ConColor {
  const diff = mobLevel - playerLevel;
  if (diff <= -6) return 'green';
  if (diff <= -2) return 'light_blue';
  if (diff <= 1) return 'white';
  if (diff <= 4) return 'yellow';
  return 'red';
}

export const CON_COLOR_CSS: Record<ConColor, string> = {
  green: '#65d44a',
  light_blue: '#5ec4f0',
  blue: '#3a7af0',
  white: '#e8e8e8',
  yellow: '#e0c43c',
  red: '#d44a17',
};
