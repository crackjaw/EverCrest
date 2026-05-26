import { describe, expect, it } from 'vitest';
import { mapToMinimapCoords } from '@/ui/helpers/mapToMinimapCoords';

describe('mapToMinimapCoords', () => {
  it('maps zone center to mini-map center', () => {
    const { x, y } = mapToMinimapCoords(640, 360, 200, 180);
    expect(x).toBeCloseTo(100);
    expect(y).toBeCloseTo(90);
  });

  it('maps zone (0,0) to mini-map (0,0)', () => {
    const { x, y } = mapToMinimapCoords(0, 0, 200, 180);
    expect(x).toBe(0);
    expect(y).toBe(0);
  });

  it('maps zone (1280, 720) to bottom-right of mini-map', () => {
    const { x, y } = mapToMinimapCoords(1280, 720, 200, 180);
    expect(x).toBe(200);
    expect(y).toBe(180);
  });
});
