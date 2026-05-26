export const PanelId = {
  CHARACTER_SHEET: 'character_sheet',
  INVENTORY: 'inventory',
  SPELL_BOOK: 'spell_book',
  COMBAT_LOG: 'combat_log',
  BUFF_BAR: 'buff_bar',
  TARGET_WINDOW: 'target_window',
  MINI_MAP: 'mini_map',
  PRESTIGE: 'prestige',
  AUTOMATION: 'automation',
} as const;

export type PanelIdValue = (typeof PanelId)[keyof typeof PanelId];

export const ALL_PANEL_IDS: readonly PanelIdValue[] = Object.values(PanelId);

export interface PanelLayoutState {
  x: number;
  y: number;
  width: number;
  height: number;
  isVisible: boolean;
  isMinimized: boolean;
}

export interface CombatLogFilterState {
  hitsToMob: boolean;
  hitsFromMob: boolean;
  missByYou: boolean;
  missByMob: boolean;
  spellCast: boolean;
  spellHit: boolean;
  loot: boolean;
  xp: boolean;
  system: boolean;
}

export interface UILayoutState {
  panels: Record<string, PanelLayoutState>;
  combatLogFilters: CombatLogFilterState;
  selectedInventoryContainerIndex: number | null;
}

export type SerializedUILayoutState = UILayoutState;

export type CombatLogCategory =
  | 'hits_to_mob'
  | 'hits_from_mob'
  | 'miss_by_you'
  | 'miss_by_mob'
  | 'spell_cast'
  | 'spell_hit'
  | 'loot'
  | 'xp'
  | 'system';

export interface MessageEntry {
  id: string;
  timestamp: number;
  category: CombatLogCategory;
  text: string;
}

export interface ToolbarButton {
  id: string;
  label: string;
  panelId?: PanelIdValue;
  isSettings?: boolean;
  isMerchant?: boolean;
  isHelp?: boolean;
  isWiki?: boolean;
}

export const TOOLBAR_BUTTONS: ToolbarButton[] = [
  { id: 'tb_char', label: 'Char', panelId: PanelId.CHARACTER_SHEET },
  { id: 'tb_inv', label: 'Inv', panelId: PanelId.INVENTORY },
  { id: 'tb_spell', label: 'Spells', panelId: PanelId.SPELL_BOOK },
  { id: 'tb_log', label: 'Log', panelId: PanelId.COMBAT_LOG },
  { id: 'tb_map', label: 'Map', panelId: PanelId.MINI_MAP },
  { id: 'tb_buff', label: 'Buffs', panelId: PanelId.BUFF_BAR },
  { id: 'tb_target', label: 'Target', panelId: PanelId.TARGET_WINDOW },
  { id: 'tb_auto', label: 'Auto', panelId: PanelId.AUTOMATION },
  { id: 'tb_merchant', label: 'Vendor', isMerchant: true },
  { id: 'tb_prestige', label: 'Prestige', panelId: PanelId.PRESTIGE },
  { id: 'tb_wiki', label: 'Wiki', isWiki: true },
  { id: 'tb_help', label: '?', isHelp: true },
  { id: 'tb_settings', label: 'Settings', isSettings: true },
];

export function defaultCombatLogFilters(): CombatLogFilterState {
  return {
    hitsToMob: true,
    hitsFromMob: true,
    missByYou: true,
    missByMob: true,
    spellCast: true,
    spellHit: true,
    loot: true,
    xp: true,
    system: true,
  };
}

export function emptyUILayoutState(): UILayoutState {
  return {
    panels: {},
    combatLogFilters: defaultCombatLogFilters(),
    selectedInventoryContainerIndex: null,
  };
}
