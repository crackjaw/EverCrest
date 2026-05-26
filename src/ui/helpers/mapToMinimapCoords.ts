export const ZONE_VIEWPORT_WIDTH = 1280;
export const ZONE_VIEWPORT_HEIGHT = 720;

export function mapToMinimapCoords(
  zoneX: number,
  zoneY: number,
  mapWidth: number,
  mapHeight: number,
): { x: number; y: number } {
  return {
    x: (zoneX / ZONE_VIEWPORT_WIDTH) * mapWidth,
    y: (zoneY / ZONE_VIEWPORT_HEIGHT) * mapHeight,
  };
}
