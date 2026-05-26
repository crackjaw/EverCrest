import { describe, expect, it, vi } from 'vitest';
import { Panel, type PanelDeps } from '@/ui/panels/Panel';
import { EventBus } from '@/core/EventBus';
import { GameState } from '@/core/GameState';
import { PanelId, emptyUILayoutState } from '@/data/types';

class TestPanel extends Panel {
  public renderCount = 0;
  buildBody(body: HTMLElement): void {
    body.textContent = 'test body';
    this.body = body;
  }
  render(): void {
    this.renderCount++;
  }
}

function makeDeps(): PanelDeps & { state: GameState; bus: EventBus } {
  const state = new GameState();
  state.uiLayout = emptyUILayoutState() as unknown as Record<string, unknown>;
  const bus = new EventBus();
  return {
    state,
    bus,
    eventBus: bus,
    gameState: state,
    onTitlePointerDown: vi.fn(),
    onResizePointerDown: vi.fn(),
    onFocus: vi.fn(),
  };
}

describe('Panel (template base)', () => {
  it('mounts to host and renders once', () => {
    const deps = makeDeps();
    const panel = new TestPanel(PanelId.CHARACTER_SHEET, deps);
    const host = document.createElement('div');
    document.body.appendChild(host);
    panel.mount(host, {
      x: 50, y: 50, width: 400, height: 300, isVisible: true, isMinimized: false,
    });
    expect(panel.root.parentElement).toBe(host);
    expect(panel.renderCount).toBe(1);
    expect(panel.root.querySelector('.panel-title-bar')).toBeTruthy();
  });

  it('toggleVisible flips the display style', () => {
    const deps = makeDeps();
    const panel = new TestPanel(PanelId.CHARACTER_SHEET, deps);
    const host = document.createElement('div');
    document.body.appendChild(host);
    panel.mount(host, {
      x: 50, y: 50, width: 400, height: 300, isVisible: true, isMinimized: false,
    });
    panel.toggleVisible();
    expect(panel.isVisible()).toBe(false);
    panel.toggleVisible();
    expect(panel.isVisible()).toBe(true);
  });

  it('persistLayout writes back to UILayoutState', () => {
    const deps = makeDeps();
    const panel = new TestPanel(PanelId.CHARACTER_SHEET, deps);
    const host = document.createElement('div');
    document.body.appendChild(host);
    panel.mount(host, {
      x: 50, y: 50, width: 400, height: 300, isVisible: true, isMinimized: false,
    });
    panel.layoutState.x = 123;
    panel.persistLayout();
    const stored = (deps.state.uiLayout as unknown as { panels: Record<string, { x: number }> }).panels[PanelId.CHARACTER_SHEET];
    expect(stored?.x).toBe(123);
  });
});
