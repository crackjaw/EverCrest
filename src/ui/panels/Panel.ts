import type { EventBus, EventHandler } from '@/core/EventBus';
import { GameEvent, type GameEventMap } from '@/core/GameEvents';
import type { GameState } from '@/core/GameState';
import type {
  PanelIdValue,
  PanelLayoutState,
  UILayoutState,
} from '@/data/types';
import { Logger } from '@/utils/Logger';
import { PANEL_MIN_SIZES, PANEL_TITLES } from './DefaultLayouts';

export interface PanelDeps {
  eventBus: EventBus;
  gameState: GameState;
  onTitlePointerDown: (panel: Panel, event: PointerEvent) => void;
  onResizePointerDown: (panel: Panel, event: PointerEvent) => void;
  onFocus: (panel: Panel) => void;
}

export abstract class Panel {
  public root!: HTMLElement;
  protected body!: HTMLElement;
  protected titleBar!: HTMLElement;
  protected resizeHandle!: HTMLElement;
  private unsubs: (() => void)[] = [];
  private errorState = false;

  public readonly minWidth: number;
  public readonly minHeight: number;

  public layoutState: PanelLayoutState;
  public width = 0;
  public height = 0;

  constructor(
    public readonly id: PanelIdValue,
    protected readonly deps: PanelDeps,
  ) {
    const minSize = PANEL_MIN_SIZES[this.id];
    this.minWidth = minSize.width;
    this.minHeight = minSize.height;
    this.layoutState = {
      x: 0,
      y: 0,
      width: minSize.width,
      height: minSize.height,
      isVisible: true,
      isMinimized: false,
    };
  }

  get title(): string {
    return PANEL_TITLES[this.id];
  }

  // ─────────────────────────── Lifecycle ───────────────────────────

  mount(host: HTMLElement, layout: PanelLayoutState): void {
    this.layoutState = { ...layout };
    this.root = this.buildChrome();
    host.appendChild(this.root);
    this.applyLayout(layout);
    this.setupSubscriptions();
    this.safeRender();
  }

  dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.root?.remove();
  }

  // ─────────────────────────── Subclass hooks ───────────────────────────

  abstract buildBody(body: HTMLElement): void;
  abstract render(): void;
  protected setupSubscriptions(): void {
    /* override */
  }

  // ─────────────────────────── Chrome ───────────────────────────

  private buildChrome(): HTMLElement {
    const root = document.createElement('div');
    root.className = 'panel';
    root.dataset.panelId = this.id;
    root.setAttribute('data-testid', `panel-${this.id}`);
    root.style.position = 'absolute';

    this.titleBar = document.createElement('div');
    this.titleBar.className = 'panel-title-bar';

    const titleText = document.createElement('span');
    titleText.textContent = this.title;
    this.titleBar.appendChild(titleText);

    const controls = document.createElement('div');
    controls.className = 'panel-controls';

    const minBtn = document.createElement('button');
    minBtn.type = 'button';
    minBtn.className = 'panel-control-button';
    minBtn.textContent = '_';
    minBtn.setAttribute('aria-label', `Minimize ${this.title}`);
    minBtn.setAttribute('data-testid', `panel-${this.id}-minimize`);
    minBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    minBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleMinimize();
    });
    controls.appendChild(minBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'panel-control-button';
    closeBtn.textContent = 'x';
    closeBtn.setAttribute('aria-label', `Close ${this.title}`);
    closeBtn.setAttribute('data-testid', `panel-${this.id}-close`);
    closeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hide();
    });
    controls.appendChild(closeBtn);

    this.titleBar.appendChild(controls);
    this.titleBar.addEventListener('pointerdown', (e) => {
      this.deps.onTitlePointerDown(this, e);
    });
    root.appendChild(this.titleBar);

    this.body = document.createElement('div');
    this.body.className = 'panel-body';
    this.buildBody(this.body);
    root.appendChild(this.body);

    this.resizeHandle = document.createElement('div');
    this.resizeHandle.className = 'panel-resize-handle';
    this.resizeHandle.setAttribute('data-testid', `panel-${this.id}-resize`);
    this.resizeHandle.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.deps.onResizePointerDown(this, e);
    });
    root.appendChild(this.resizeHandle);

    root.addEventListener('pointerdown', () => this.deps.onFocus(this), { capture: true });

    return root;
  }

  // ─────────────────────────── Layout ───────────────────────────

  applyLayout(layout: PanelLayoutState): void {
    this.layoutState = { ...layout };
    this.width = layout.width;
    this.height = layout.height;
    this.root.style.left = `${layout.x}px`;
    this.root.style.top = `${layout.y}px`;
    this.root.style.width = `${layout.width}px`;
    this.root.style.height = `${layout.height}px`;
    this.root.style.display = layout.isVisible ? 'block' : 'none';
    this.root.classList.toggle('minimized', layout.isMinimized);
  }

  setPositionFast(x: number, y: number): void {
    // Direct left/top assignment is fast enough for an HTML overlay panel and
    // avoids the previous transform-vs-layoutState delta bug where the panel
    // appeared to lag the cursor until pointerup.
    this.root.style.left = `${x}px`;
    this.root.style.top = `${y}px`;
    this.root.style.transform = '';
    this.layoutState.x = x;
    this.layoutState.y = y;
  }

  setSizeFast(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.root.style.width = `${width}px`;
    this.root.style.height = `${height}px`;
    this.layoutState.width = width;
    this.layoutState.height = height;
  }

  finalizeDrag(): void {
    this.root.style.transform = '';
    this.root.style.left = `${this.layoutState.x}px`;
    this.root.style.top = `${this.layoutState.y}px`;
    this.persistLayout();
  }

  finalizeResize(): void {
    this.persistLayout();
  }

  persistLayout(): void {
    const ui = this.deps.gameState.uiLayout as unknown as UILayoutState;
    ui.panels[this.id] = { ...this.layoutState };
    this.deps.eventBus.emit(GameEvent.PANEL_MOVED, {
      panelId: this.id,
      x: this.layoutState.x,
      y: this.layoutState.y,
    });
    this.deps.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
    Logger.debug('Panel layout persisted', { panelId: this.id });
  }

  // ─────────────────────────── Visibility ───────────────────────────

  show(): void {
    this.layoutState.isVisible = true;
    this.root.style.display = 'block';
    Logger.info('Panel shown', { panelId: this.id });
    this.persistLayout();
  }

  hide(): void {
    this.layoutState.isVisible = false;
    this.root.style.display = 'none';
    Logger.info('Panel hidden', { panelId: this.id });
    this.persistLayout();
  }

  toggleVisible(): void {
    if (this.layoutState.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  toggleMinimize(): void {
    this.layoutState.isMinimized = !this.layoutState.isMinimized;
    this.root.classList.toggle('minimized', this.layoutState.isMinimized);
    Logger.info('Panel minimize toggled', {
      panelId: this.id,
      minimized: this.layoutState.isMinimized,
    });
    this.persistLayout();
  }

  isVisible(): boolean {
    return this.layoutState.isVisible;
  }

  // ─────────────────────────── Subscriptions ───────────────────────────

  protected subscribe<K extends keyof GameEventMap>(
    event: K,
    handler: EventHandler<K>,
  ): void {
    this.unsubs.push(this.deps.eventBus.on(event, handler));
  }

  // ─────────────────────────── Render safety ───────────────────────────

  safeRender(): void {
    if (this.errorState) return;
    try {
      this.render();
    } catch (err) {
      this.renderErrorState(err);
    }
  }

  private renderErrorState(err: unknown): void {
    Logger.error('Panel render failed', { panelId: this.id, error: String(err) });
    if (this.body) {
      this.body.textContent = 'Panel error — see debug log.';
      this.body.classList.add('panel-error-state');
    }
    this.errorState = true;
  }
}
