import { describe, expect, it } from 'vitest';
import { CON_COLOR_CSS, calculateConColor } from '@/ui/helpers/conColor';

describe('calculateConColor', () => {
  it('returns green for mobs 6+ levels below the player', () => {
    expect(calculateConColor(1, 7)).toBe('green');
    expect(calculateConColor(1, 50)).toBe('green');
  });

  it('returns light_blue for 2-5 levels below', () => {
    expect(calculateConColor(10, 12)).toBe('light_blue');
    expect(calculateConColor(10, 15)).toBe('light_blue');
  });

  it('returns white for ±1 level', () => {
    expect(calculateConColor(10, 10)).toBe('white');
    expect(calculateConColor(11, 10)).toBe('white');
    expect(calculateConColor(9, 10)).toBe('white');
  });

  it('returns yellow for 2-4 levels above player', () => {
    expect(calculateConColor(13, 10)).toBe('yellow');
    expect(calculateConColor(14, 10)).toBe('yellow');
  });

  it('returns red for 5+ levels above player', () => {
    expect(calculateConColor(15, 10)).toBe('red');
    expect(calculateConColor(50, 1)).toBe('red');
  });

  it('CON_COLOR_CSS has an entry for every con color value', () => {
    const colors: Array<keyof typeof CON_COLOR_CSS> = [
      'green', 'light_blue', 'blue', 'white', 'yellow', 'red',
    ];
    for (const c of colors) expect(CON_COLOR_CSS[c]).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
