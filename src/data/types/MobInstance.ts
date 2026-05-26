export interface MobInstance {
  id: string;
  mobDefId: string;
  currentHP: number;
  maxHP: number;
  spawnedAt: number;
  inCombatWith: string | null;
  isAggroed: boolean;
  position?: { x: number; y: number };
}
