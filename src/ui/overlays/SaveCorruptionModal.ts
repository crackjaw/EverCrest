export type CorruptionReason =
  | 'integrity_check_failed'
  | 'migration_failed'
  | 'json_parse_error'
  | 'future_version';

interface ShowOptions {
  reason: CorruptionReason;
  rawSaveData: string;
  onTryAgain: () => void;
  onReset: () => void;
  onExport: () => void;
}

const REASON_TEXT: Record<CorruptionReason, string> = {
  integrity_check_failed: 'Save data could not be verified.',
  migration_failed:
    'Your save is from an older version and could not be updated automatically.',
  json_parse_error: 'Save data is corrupted.',
  future_version: 'This save is from a newer version of EverCrest.',
};

let activeOverlay: HTMLElement | null = null;

export const SaveCorruptionModal = {
  show(opts: ShowOptions): void {
    if (activeOverlay) return;

    const overlay = document.createElement('div');
    overlay.id = 'save-corruption-modal';
    overlay.className = 'evercrest-modal-blocker';
    overlay.setAttribute('data-testid', 'save-corruption-modal');

    const panel = document.createElement('div');
    panel.className = 'evercrest-modal-panel evercrest-corruption-panel';

    const heading = document.createElement('h2');
    heading.textContent = 'Save Recovery';
    panel.appendChild(heading);

    const reasonEl = document.createElement('p');
    reasonEl.textContent = REASON_TEXT[opts.reason];
    panel.appendChild(reasonEl);

    const buttonRow = document.createElement('div');
    buttonRow.className = 'evercrest-button-row';

    const tryAgainBtn = createButton('Try Again', 'save-corruption-try-again', () => {
      SaveCorruptionModal.hide();
      opts.onTryAgain();
    });
    buttonRow.appendChild(tryAgainBtn);

    const exportBtn = createButton('Export Broken Save', 'save-corruption-export', opts.onExport);
    buttonRow.appendChild(exportBtn);

    const resetBtn = createButton('Reset to Fresh Character', 'save-corruption-reset', () => {
      if (confirm('Are you sure? All progress will be lost.')) {
        SaveCorruptionModal.hide();
        opts.onReset();
      }
    });
    resetBtn.classList.add('evercrest-button-danger');
    buttonRow.appendChild(resetBtn);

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

function createButton(label: string, testId: string, onClick: () => void): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = label;
  btn.setAttribute('data-testid', testId);
  btn.addEventListener('click', onClick);
  return btn;
}
