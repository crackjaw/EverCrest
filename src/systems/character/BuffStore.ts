import type { BuffInstance } from '@/data/types';

export class BuffStore {
  private active = new Map<string, BuffInstance>();

  addBuff(buff: BuffInstance): void {
    this.active.set(buff.instanceId, buff);
  }

  removeBuff(instanceId: string): boolean {
    return this.active.delete(instanceId);
  }

  getActiveBuffs(): readonly BuffInstance[] {
    return [...this.active.values()];
  }

  /**
   * Removes and returns all buffs that expired at or before `now`.
   * Called by CharacterSystem.tick(); each returned buff should be announced
   * via the EventBus (BUFF_EXPIRED).
   */
  expireDueBuffs(now: number): BuffInstance[] {
    const expired: BuffInstance[] = [];
    for (const [id, buff] of this.active) {
      if (buff.expiresAt <= now) {
        expired.push(buff);
        this.active.delete(id);
      }
    }
    return expired;
  }

  clear(): void {
    this.active.clear();
  }

  get size(): number {
    return this.active.size;
  }
}
