import { GameEvent } from '@/core/GameEvents';
import {
  PanelId,
  type CharacterState,
  type Result,
  type SpellDefinition,
} from '@/data/types';
import { Panel, type PanelDeps } from './Panel';

export interface SpellBookPanelDeps extends PanelDeps {
  getCharacter: () => CharacterState;
  getSpellDefinition: (id: string) => SpellDefinition | undefined;
  memorizeSpell: (spellId: string, slotIndex: number) => Result;
}

const DRAG_MIME = 'application/x-evercrest-spell';

export class SpellBookPanel extends Panel {
  private memorizedBar!: HTMLElement;
  private spellList!: HTMLElement;
  private previewSection!: HTMLElement;
  private selectedSpellId: string | null = null;

  constructor(private readonly spellDeps: SpellBookPanelDeps) {
    super(PanelId.SPELL_BOOK, spellDeps);
  }

  buildBody(body: HTMLElement): void {
    body.className = 'panel-body spell-book-body';
    this.body = body;

    const memLabel = document.createElement('div');
    memLabel.className = 'sb-section-label';
    memLabel.textContent = 'Memorized';
    body.appendChild(memLabel);

    this.memorizedBar = document.createElement('div');
    this.memorizedBar.className = 'sb-memorized-bar';
    this.memorizedBar.setAttribute('data-testid', 'spell-book-memorized');
    body.appendChild(this.memorizedBar);

    const listLabel = document.createElement('div');
    listLabel.className = 'sb-section-label';
    listLabel.textContent = 'Known Spells';
    body.appendChild(listLabel);

    this.spellList = document.createElement('div');
    this.spellList.className = 'sb-known-list';
    this.spellList.setAttribute('data-testid', 'spell-book-known');
    body.appendChild(this.spellList);

    this.previewSection = document.createElement('div');
    this.previewSection.className = 'sb-preview';
    this.previewSection.setAttribute('data-testid', 'spell-book-preview');
    body.appendChild(this.previewSection);
  }

  protected override setupSubscriptions(): void {
    this.subscribe(GameEvent.LEVEL_UP, () => this.safeRender());
    this.subscribe(GameEvent.STAT_CHANGED, () => this.safeRender());
  }

  render(): void {
    const c = this.spellDeps.getCharacter();
    this.renderMemorizedBar(c);
    this.renderKnownList(c);
    this.renderPreview();
  }

  private renderMemorizedBar(c: CharacterState): void {
    this.memorizedBar.textContent = '';
    for (let i = 0; i < c.memorizedSpells.length; i++) {
      const slot = document.createElement('div');
      slot.className = 'sb-mem-slot';
      slot.setAttribute('data-testid', `sb-mem-slot-${i}`);
      const spellId = c.memorizedSpells[i];
      if (spellId) {
        const def = this.spellDeps.getSpellDefinition(spellId);
        slot.textContent = def?.name.slice(0, 6) ?? spellId.slice(0, 6);
      } else {
        slot.textContent = String(i + 1);
        slot.classList.add('sb-mem-slot-empty');
      }
      slot.addEventListener('click', () => this.onSlotClick(i));
      slot.addEventListener('dragover', (e) => {
        if (e.dataTransfer?.types.includes(DRAG_MIME)) e.preventDefault();
      });
      slot.addEventListener('drop', (e) => this.onSlotDrop(e, i));
      this.memorizedBar.appendChild(slot);
    }
  }

  private renderKnownList(c: CharacterState): void {
    this.spellList.textContent = '';
    const byLevel = new Map<number, SpellDefinition[]>();
    for (const spellId of c.knownSpells) {
      const def = this.spellDeps.getSpellDefinition(spellId);
      if (!def) continue;
      const arr = byLevel.get(def.levelRequired) ?? [];
      arr.push(def);
      byLevel.set(def.levelRequired, arr);
    }
    const sortedLevels = [...byLevel.keys()].sort((a, b) => a - b);
    for (const level of sortedLevels) {
      const header = document.createElement('div');
      header.className = 'sb-level-header';
      header.textContent = `Level ${level}`;
      this.spellList.appendChild(header);
      for (const def of byLevel.get(level) ?? []) {
        const row = document.createElement('div');
        row.className = 'sb-spell-row';
        row.dataset.spellId = def.id;
        row.setAttribute('data-testid', `sb-spell-${def.id}`);
        row.textContent = def.name;
        row.draggable = true;
        if (this.selectedSpellId === def.id) row.classList.add('sb-spell-selected');
        row.addEventListener('click', () => this.onSpellClick(def.id));
        row.addEventListener('dragstart', (e) => {
          if (e.dataTransfer) {
            e.dataTransfer.setData(DRAG_MIME, def.id);
            e.dataTransfer.effectAllowed = 'copy';
          }
        });
        this.spellList.appendChild(row);
      }
    }
  }

  private renderPreview(): void {
    this.previewSection.textContent = '';
    if (!this.selectedSpellId) {
      this.previewSection.textContent = 'Select a spell to preview.';
      return;
    }
    const def = this.spellDeps.getSpellDefinition(this.selectedSpellId);
    if (!def) return;

    const name = document.createElement('div');
    name.className = 'sb-preview-name';
    name.textContent = def.name;
    this.previewSection.appendChild(name);

    const desc = document.createElement('div');
    desc.className = 'sb-preview-desc';
    desc.textContent = def.description;
    this.previewSection.appendChild(desc);

    const stats = document.createElement('div');
    stats.className = 'sb-preview-stats';
    const parts = [`Mana: ${def.manaCost}`, `Cast: ${def.castTimeMs / 1000}s`];
    if (def.cooldownMs > 0) parts.push(`Cooldown: ${def.cooldownMs / 1000}s`);
    if (def.damageRange) parts.push(`Damage: ${def.damageRange.min}-${def.damageRange.max}`);
    if (def.healRange) parts.push(`Heal: ${def.healRange.min}-${def.healRange.max}`);
    stats.textContent = parts.join('  ');
    this.previewSection.appendChild(stats);
  }

  private onSpellClick(spellId: string): void {
    this.selectedSpellId = this.selectedSpellId === spellId ? null : spellId;
    this.safeRender();
  }

  private onSlotClick(slotIndex: number): void {
    if (!this.selectedSpellId) return;
    this.spellDeps.memorizeSpell(this.selectedSpellId, slotIndex);
    this.selectedSpellId = null;
    this.safeRender();
  }

  private onSlotDrop(e: DragEvent, slotIndex: number): void {
    if (!e.dataTransfer) return;
    e.preventDefault();
    const spellId = e.dataTransfer.getData(DRAG_MIME);
    if (!spellId) return;
    this.spellDeps.memorizeSpell(spellId, slotIndex);
    this.safeRender();
  }
}
