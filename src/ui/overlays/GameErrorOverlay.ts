import { Logger } from '@/utils/Logger';

interface ErrorAction {
  label: string;
  onClick: () => void;
}

let activeOverlay: HTMLElement | null = null;

function copyLogsToClipboard(): void {
  const logs = Logger.exportLogs();
  if (navigator.clipboard) {
    void navigator.clipboard.writeText(logs);
  }
}

export const GameErrorOverlay = {
  show(options: {
    message: string;
    diagnostics?: Record<string, unknown>;
    actions?: ErrorAction[];
  }): void {
    if (activeOverlay) return;

    if (options.diagnostics) {
      Logger.error(options.message, options.diagnostics);
    }

    const overlay = document.createElement('div');
    overlay.id = 'game-error-overlay';
    overlay.className = 'evercrest-modal-blocker';
    overlay.setAttribute('data-testid', 'game-error-overlay');

    const panel = document.createElement('div');
    panel.className = 'evercrest-modal-panel evercrest-error-panel';

    const heading = document.createElement('h2');
    heading.textContent = 'Game Error';
    panel.appendChild(heading);

    const messageEl = document.createElement('p');
    messageEl.textContent = options.message;
    panel.appendChild(messageEl);

    const actions = options.actions ?? [
      { label: 'Reload Page', onClick: () => location.reload() },
      { label: 'Copy Diagnostics', onClick: copyLogsToClipboard },
    ];

    const buttonRow = document.createElement('div');
    buttonRow.className = 'evercrest-button-row';
    actions.forEach((action) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = action.label;
      btn.setAttribute('data-testid', `game-error-action-${action.label.toLowerCase().replace(/\s+/g, '-')}`);
      btn.addEventListener('click', action.onClick);
      buttonRow.appendChild(btn);
    });
    panel.appendChild(buttonRow);

    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    activeOverlay = overlay;
  },

  hide(): void {
    if (activeOverlay) {
      activeOverlay.remove();
      activeOverlay = null;
    }
  },
};
