import type { BuffEffect } from './SpellDefinition';

export interface BuffInstance {
  instanceId: string;
  spellId: string;
  appliedAt: number;
  expiresAt: number;
  effects: BuffEffect[];
}
