import { Logger } from '@/utils/Logger';

let panelEl: HTMLElement | null = null;
let hotkeyHandler: ((e: KeyboardEvent) => void) | null = null;

function buildPanel(): HTMLElement {
  const panel = document.createElement('div');
  panel.id = 'debug-panel';
  panel.className = 'evercrest-debug-panel';
  panel.setAttribute('data-testid', 'debug-panel');

  const header = document.createElement('div');
  header.className = 'evercrest-debug-header';
  header.textContent = 'EverCrest Debug Panel';
  panel.appendChild(header);

  const buttonRow = document.createElement('div');
  buttonRow.className = 'evercrest-button-row';

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.textContent = 'Copy Logs to Clipboard';
  copyBtn.setAttribute('data-testid', 'debug-copy-logs');
  copyBtn.addEventListener('click', () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(Logger.exportLogs());
    }
  });
  buttonRow.appendChild(copyBtn);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = 'Close (Ctrl+Shift+D)';
  closeBtn.setAttribute('data-testid', 'debug-close');
  closeBtn.addEventListener('click', () => DebugPanel.hide());
  buttonRow.appendChild(closeBtn);

  panel.appendChild(buttonRow);

  const logsList = document.createElement('div');
  logsList.className = 'evercrest-debug-logs';
  logsList.setAttribute('data-testid', 'debug-logs');
  panel.appendChild(logsList);

  const refresh = (): void => {
    if (!panelEl) return;
    const logs = Logger.getRecentLogs();
    logsList.textContent = '';
    logs.slice(-100).forEach((entry) => {
      const row = document.createElement('div');
      row.className = `evercrest-log-entry log-${entry.level}`;
      row.textContent = `[${entry.timestamp}] [${entry.level.toUpperCase()}] ${entry.message}`;
      logsList.appendChild(row);
    });
  };
  refresh();
  const intervalId = window.setInterval(refresh, 1000);
  panel.dataset.refreshIntervalId = String(intervalId);

  return panel;
}

export const DebugPanel = {
  install(): void {
    if (hotkeyHandler) return;
    hotkeyHandler = (e: KeyboardEvent): void => {
      const isModCombo = (e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'D' || e.key === 'd');
      if (isModCombo) {
        e.preventDefault();
        DebugPanel.toggle();
      }
    };
    window.addEventListener('keydown', hotkeyHandler);
  },

  uninstall(): void {
    if (hotkeyHandler) {
      window.removeEventListener('keydown', hotkeyHandler);
      hotkeyHandler = null;
    }
    DebugPanel.hide();
  },

  toggle(): void {
    if (panelEl) {
      DebugPanel.hide();
    } else {
      DebugPanel.show();
    }
  },

  show(): void {
    if (panelEl) return;
    panelEl = buildPanel();
    document.body.appendChild(panelEl);
  },

  hide(): void {
    if (!panelEl) return;
    const intervalAttr = panelEl.dataset.refreshIntervalId;
    if (intervalAttr) {
      clearInterval(Number(intervalAttr));
    }
    panelEl.remove();
    panelEl = null;
  },
};
