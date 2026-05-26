import type { CombatLogCategory, CombatLogFilterState, MessageEntry } from '@/data/types';

export const COMBAT_LOG_CAPACITY = 1000;
export const COMBAT_LOG_VISIBLE_LIMIT = 200;

export class CombatLogModel {
  private buffer: MessageEntry[] = [];
  private nextId = 0;

  push(category: CombatLogCategory, text: string): MessageEntry {
    const entry: MessageEntry = {
      id: String(this.nextId++),
      timestamp: Date.now(),
      category,
      text,
    };
    this.buffer.push(entry);
    if (this.buffer.length > COMBAT_LOG_CAPACITY) {
      this.buffer.shift();
    }
    return entry;
  }

  getAll(): readonly MessageEntry[] {
    return [...this.buffer];
  }

  getVisible(filters: CombatLogFilterState): MessageEntry[] {
    return this.buffer.filter((e) => shouldShowMessage(e, filters)).slice(-COMBAT_LOG_VISIBLE_LIMIT);
  }

  clear(): void {
    this.buffer = [];
    this.nextId = 0;
  }

  get size(): number {
    return this.buffer.length;
  }
}

export function shouldShowMessage(entry: MessageEntry, filters: CombatLogFilterState): boolean {
  switch (entry.category) {
    case 'hits_to_mob':
      return filters.hitsToMob;
    case 'hits_from_mob':
      return filters.hitsFromMob;
    case 'miss_by_you':
      return filters.missByYou;
    case 'miss_by_mob':
      return filters.missByMob;
    case 'spell_cast':
      return filters.spellCast;
    case 'spell_hit':
      return filters.spellHit;
    case 'loot':
      return filters.loot;
    case 'xp':
      return filters.xp;
    case 'system':
      return filters.system;
  }
}
