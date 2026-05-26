import type { GameManager } from '@/boot/GameManager';
import type { EventBus } from '@/core/EventBus';
import { GameEvent } from '@/core/GameEvents';
import { ServiceBase } from '@/core/ServiceBase';
import type { GameState } from '@/core/GameState';
import {
  PanelId,
  type CombatState,
  type PanelIdValue,
  type UILayoutState,
  emptyUILayoutState,
} from '@/data/types';
import { Logger } from '@/utils/Logger';
import { DragController } from './DragController';
import { ResizeController } from './ResizeController';
import { Toolbar } from './Toolbar';
import { TooltipManager } from './TooltipManager';
import { DeathModal } from './overlays/DeathModal';
import { SettingsOverlay } from './overlays/SettingsOverlay';
import { Panel, type PanelDeps } from './panels/Panel';
import { BuffBarPanel } from './panels/BuffBarPanel';
import { TargetWindow } from './panels/TargetWindow';
import { MiniMapPanel } from './panels/MiniMapPanel';
import { CombatLogPanel } from './panels/CombatLogPanel';
import { CharacterSheetPanel } from './panels/CharacterSheetPanel';
import { InventoryPanel } from './panels/InventoryPanel';
import { SpellBookPanel } from './panels/SpellBookPanel';
import { PrestigePanel } from './panels/PrestigePanel';
import { AutomationPanel } from './panels/AutomationPanel';
import { CombatLogModel } from './panels/CombatLogModel';
import {
  DEFAULT_PANEL_LAYOUTS,
  DEFAULT_PANEL_VISIBILITY,
  getDefaultLayout,
} from './panels/DefaultLayouts';

export class UIManager extends ServiceBase {
  private panels = new Map<PanelIdValue, Panel>();
  private toolbar: Toolbar | null = null;
  private dragController = new DragController();
  private resizeController = new ResizeController();
  private tooltipManager = new TooltipManager();
  private deathModal = new DeathModal();
  private combatLogModel = new CombatLogModel();
  private nextZ = 100;
  private overlayHost: HTMLElement | null = null;
  private keydownHandler: ((e: KeyboardEvent) => void) | null = null;

  constructor(
    eventBus: EventBus,
    private readonly state: GameState,
    private readonly gameManager: GameManager,
  ) {
    super(eventBus);
  }

  initialize(): void {
    this.ensureLayoutState();

    this.overlayHost = document.getElementById('ui-overlay');
    if (!this.overlayHost) {
      this.overlayHost = document.createElement('div');
      this.overlayHost.id = 'ui-overlay';
      document.body.appendChild(this.overlayHost);
    }

    this.toolbar = new Toolbar(this, this.gameManager);
    this.toolbar.mount();
    this.installGlobalKeydown();
    this.createAllPanels();
    this.applyLayoutFromState();

    this.subscribe(GameEvent.SHOW_DEATH_MODAL, (payload) => this.showDeathModal(payload));
    Logger.info('UIManager initialized');
  }

  getPanel<T extends Panel = Panel>(id: PanelIdValue): T | null {
    return (this.panels.get(id) as T | undefined) ?? null;
  }

  togglePanel(id: PanelIdValue): void {
    const panel = this.panels.get(id);
    if (panel) panel.toggleVisible();
  }

  bringToFront(panel: Panel): void {
    this.nextZ += 1;
    panel.root.style.zIndex = String(this.nextZ);
  }

  resetLayout(): void {
    const ui = this.getLayout();
    for (const id of Object.keys(DEFAULT_PANEL_LAYOUTS) as PanelIdValue[]) {
      ui.panels[id] = {
        ...getDefaultLayout(id),
        isVisible: DEFAULT_PANEL_VISIBILITY[id],
      };
      const panel = this.panels.get(id);
      if (panel) panel.applyLayout(ui.panels[id]!);
    }
    Logger.info('UI layout reset to defaults');
    this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
  }

  getTooltipManager(): TooltipManager {
    return this.tooltipManager;
  }

  getCombatLogModel(): CombatLogModel {
    return this.combatLogModel;
  }

  protected override onDispose(): void {
    for (const panel of this.panels.values()) panel.dispose();
    this.panels.clear();
    this.toolbar?.dispose();
    this.toolbar = null;
    this.dragController.dispose();
    this.resizeController.dispose();
    this.tooltipManager.hide();
    this.deathModal.hide();
    if (this.keydownHandler) {
      window.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }
  }

  // ─────────────────────────── Internal ───────────────────────────

  private getLayout(): UILayoutState {
    return this.state.uiLayout as unknown as UILayoutState;
  }

  private ensureLayoutState(): void {
    const current = this.state.uiLayout as unknown as Partial<UILayoutState>;
    if (!current || typeof current.panels === 'undefined') {
      this.state.uiLayout = emptyUILayoutState() as unknown as Record<string, unknown>;
    }
  }

  private buildPanelDeps(): PanelDeps {
    return {
      eventBus: this.eventBus,
      gameState: this.state,
      onTitlePointerDown: (panel, e) => this.dragController.beginDrag(panel, e),
      onResizePointerDown: (panel, e) => this.resizeController.beginResize(panel, e),
      onFocus: (panel) => this.bringToFront(panel),
    };
  }

  private createAllPanels(): void {
    if (!this.overlayHost) return;
    const deps = this.buildPanelDeps();
    const gm = this.gameManager;

    const buff = new BuffBarPanel({
      ...deps,
      getActiveBuffs: () => gm.characterSystem?.getActiveBuffs() ?? [],
    });
    const target = new TargetWindow({
      ...deps,
      getCombatState: () => gm.gameState.combat as unknown as CombatState,
      getMobInstance: (id) => gm.worldSystem?.getMobInstance(id) ?? null,
      getMobDefinition: (id) => gm.dataManager.getMob(id),
      getPlayerLevel: () => gm.characterSystem?.getCurrentLevel() ?? 1,
    });
    const mini = new MiniMapPanel({
      ...deps,
      getActiveZone: () => {
        const world = gm.gameState.world as { activeZoneId?: string };
        return world.activeZoneId ? gm.dataManager.getZone(world.activeZoneId) : undefined;
      },
      getActiveMobs: () => gm.worldSystem?.getActiveMobs() ?? [],
      getZoneById: (zoneId) => gm.dataManager.getZone(zoneId),
      getPlayerLevel: () => gm.characterSystem?.getCurrentLevel() ?? 1,
      isInCombat: () =>
        (gm.gameState.combat as { inCombat?: boolean }).inCombat ?? false,
      travelTo: (zoneId) => gm.worldSystem?.travelTo(zoneId) ?? { ok: false, reason: 'invalid_target' },
    });
    const log = new CombatLogPanel({
      ...deps,
      model: this.combatLogModel,
      getFilters: () => this.getLayout().combatLogFilters,
      setFilters: (next) => {
        this.getLayout().combatLogFilters = next;
        this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
      },
    });
    const cs = new CharacterSheetPanel({
      ...deps,
      getCharacter: () => gm.characterSystem!.getCharacter(),
      getInventory: () => gm.characterSystem!.getInventory(),
      getMaxHP: () => gm.characterSystem!.getMaxHP(),
      getMaxMP: () => gm.characterSystem!.getMaxMP(),
      getAC: () => gm.characterSystem!.getAC(),
      getATK: () => gm.characterSystem!.getATK(),
      allocateStatPoints: (alloc) => {
        gm.characterSystem!.allocateStatPoints(alloc);
      },
      getAscensionCount: () => gm.prestigeSystem?.getTelemetry().ascensionCount ?? 0,
      getItemDefinition: (id) => gm.dataManager.getItem(id),
      tooltipManager: this.tooltipManager,
      unequip: (slot) => {
        gm.characterSystem!.unequip(slot);
      },
    });
    const inv = new InventoryPanel({
      ...deps,
      getInventory: () => gm.characterSystem!.getInventory(),
      getItemDefinition: (id) => gm.dataManager.getItem(id),
      getUILayout: () => this.getLayout(),
      setSelectedContainer: (idx) => {
        this.getLayout().selectedInventoryContainerIndex = idx;
      },
      tooltipManager: this.tooltipManager,
      equip: (from, targetSlot) => gm.characterSystem!.equip(from, targetSlot),
    });
    const spell = new SpellBookPanel({
      ...deps,
      getCharacter: () => gm.characterSystem!.getCharacter(),
      getSpellDefinition: (id) => gm.dataManager.getSpell(id),
      memorizeSpell: (spellId, slot) => gm.characterSystem!.memorizeSpell(spellId, slot),
    });

    const prestige = new PrestigePanel({
      ...deps,
      getPrestigeSystem: () => gm.prestigeSystem,
      getCharacterSystem: () => gm.characterSystem,
      triggerAscend: () => {
        void gm.prestigeSystem?.ascend();
      },
    });

    const automation = new AutomationPanel({
      ...deps,
      getAbilities: () => gm.dataManager.getAutomationAbilities(),
      getApBalance: () => gm.automationSystem?.getApBalance() ?? 0,
      isUnlocked: (id) => gm.automationSystem?.isAbilityUnlocked(id) ?? false,
      isCampScriptActive: () => gm.automationSystem?.isCampScriptActive() ?? false,
      getCurrentLevel: () => gm.characterSystem?.getCurrentLevel() ?? 1,
      purchaseAbility: (id) =>
        gm.automationSystem?.purchaseAbility(id) ?? { ok: false, reason: 'invalid_target' },
      toggleCampScript: () =>
        gm.automationSystem?.toggleCampScript() ?? { ok: false, reason: 'invalid_target' },
      tooltipManager: this.tooltipManager,
    });

    this.panels.set(PanelId.BUFF_BAR, buff);
    this.panels.set(PanelId.TARGET_WINDOW, target);
    this.panels.set(PanelId.MINI_MAP, mini);
    this.panels.set(PanelId.COMBAT_LOG, log);
    this.panels.set(PanelId.CHARACTER_SHEET, cs);
    this.panels.set(PanelId.INVENTORY, inv);
    this.panels.set(PanelId.SPELL_BOOK, spell);
    this.panels.set(PanelId.PRESTIGE, prestige);
    this.panels.set(PanelId.AUTOMATION, automation);
  }

  private applyLayoutFromState(): void {
    if (!this.overlayHost) return;
    const ui = this.getLayout();
    for (const [id, panel] of this.panels.entries()) {
      const stored = ui.panels[id];
      const layout = stored ?? {
        ...getDefaultLayout(id),
        isVisible: DEFAULT_PANEL_VISIBILITY[id],
      };
      panel.mount(this.overlayHost, layout);
    }
  }

  private showDeathModal(payload: { debtAdded: number }): void {
    this.gameManager.combatEngine?.pause();
    this.deathModal.show({
      debtAdded: payload.debtAdded,
      onRespawn: () => {
        this.gameManager.characterSystem?.respawn();
        this.gameManager.combatEngine?.resume();
      },
    });
  }

  private installGlobalKeydown(): void {
    this.keydownHandler = (e: KeyboardEvent): void => {
      const active = document.activeElement;
      const typing =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active?.getAttribute('contenteditable') === 'true';
      if (typing) return;

      // Tab cycles mob target (MMO-style). Shift+Tab cycles backward.
      if (e.key === 'Tab') {
        e.preventDefault();
        this.gameManager.combatEngine?.cycleTarget(e.shiftKey ? -1 : 1);
        return;
      }

      // 1-9 action bar hotkeys
      const slotIdx = parseInt(e.key, 10);
      if (slotIdx >= 1 && slotIdx <= 9) {
        e.preventDefault();
        this.gameManager.combatEngine?.castSpell(slotIdx - 1);
        return;
      }

      // Escape opens settings (unless a modal is up)
      if (e.key === 'Escape' && !this.deathModal.isShowing()) {
        e.preventDefault();
        SettingsOverlay.show(this.gameManager);
      }
    };
    window.addEventListener('keydown', this.keydownHandler);
  }
}
