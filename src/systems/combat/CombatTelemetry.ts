export interface CombatTelemetryEntry {
  mobDefId: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  endReason: 'killed' | 'fled' | 'player_died';
  damageDealt: number;
  damageTaken: number;
  hitsLanded: number;
  hitsMissed: number;
  spellsCast: number;
}

const MAX_TELEMETRY_ENTRIES = 100;

export class CombatTelemetry {
  private buffer: CombatTelemetryEntry[] = [];

  push(entry: CombatTelemetryEntry): void {
    this.buffer.push(entry);
    if (this.buffer.length > MAX_TELEMETRY_ENTRIES) {
      this.buffer.shift();
    }
  }

  getRecent(): readonly CombatTelemetryEntry[] {
    return [...this.buffer];
  }

  clear(): void {
    this.buffer = [];
  }

  get size(): number {
    return this.buffer.length;
  }
}
