import { describe, expect, it, vi, afterEach } from 'vitest';
import { Toolbar } from '@/ui/Toolbar';
import { TOOLBAR_BUTTONS } from '@/data/types';

afterEach(() => {
  document.body.textContent = '';
});

describe('Toolbar', () => {
  it('renders one button per TOOLBAR_BUTTONS entry', () => {
    const ui = { togglePanel: vi.fn() } as unknown as ConstructorParameters<typeof Toolbar>[0];
    const gm = { eventBus: { on: vi.fn(() => () => {}) }, characterSystem: { getCurrentLevel: () => 1 }, persistenceSystem: { getLastSavedInfo: () => null } } as unknown as ConstructorParameters<typeof Toolbar>[1];
    const toolbar = new Toolbar(ui, gm);
    toolbar.mount();
    const buttons = document.querySelectorAll('.evercrest-toolbar button');
    expect(buttons.length).toBe(TOOLBAR_BUTTONS.length);
  });

  it('togglePanel called when non-settings button clicked', () => {
    const togglePanel = vi.fn();
    const ui = { togglePanel } as unknown as ConstructorParameters<typeof Toolbar>[0];
    const gm = { eventBus: { on: vi.fn(() => () => {}) }, characterSystem: { getCurrentLevel: () => 1 }, persistenceSystem: { getLastSavedInfo: () => null } } as unknown as ConstructorParameters<typeof Toolbar>[1];
    const toolbar = new Toolbar(ui, gm);
    toolbar.mount();
    const button = document.querySelector('[data-testid="toolbar-tb_char"]') as HTMLButtonElement;
    expect(button).toBeTruthy();
    button?.click();
    expect(togglePanel).toHaveBeenCalledWith('character_sheet');
  });

  it('dispose removes the toolbar element', () => {
    const ui = { togglePanel: vi.fn() } as unknown as ConstructorParameters<typeof Toolbar>[0];
    const gm = { eventBus: { on: vi.fn(() => () => {}) }, characterSystem: { getCurrentLevel: () => 1 }, persistenceSystem: { getLastSavedInfo: () => null } } as unknown as ConstructorParameters<typeof Toolbar>[1];
    const toolbar = new Toolbar(ui, gm);
    toolbar.mount();
    expect(document.querySelector('.evercrest-toolbar')).toBeTruthy();
    toolbar.dispose();
    expect(document.querySelector('.evercrest-toolbar')).toBeFalsy();
  });
});
