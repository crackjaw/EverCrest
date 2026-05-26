import type { SlotMetadata } from '@/data/types';

interface ShowOptions {
  metadata: SlotMetadata;
  onConfirm: () => void;
  onCancel: () => void;
}

let activeOverlay: HTMLElement | null = null;

export const DeleteSaveConfirmation = {
  show(opts: ShowOptions): void {
    if (activeOverlay) return;

    const overlay = document.createElement('div');
    overlay.className = 'evercrest-modal-blocker';
    overlay.setAttribute('data-testid', 'delete-save-confirmation');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'delete-save-heading');

    const panel = document.createElement('div');
    panel.className = 'evercrest-modal-panel';

    const heading = document.createElement('h2');
    heading.id = 'delete-save-heading';
    heading.textContent = 'Delete Save?';
    panel.appendChild(heading);

    const summary = document.createElement('p');
    summary.textContent = `${opts.metadata.characterName} — Level ${opts.metadata.characterLevel} ${opts.metadata.characterClass}`;
    panel.appendChild(summary);

    const warning = document.createElement('p');
    warning.className = 'evercrest-warning-text';
    warning.textContent = 'This cannot be undone.';
    panel.appendChild(warning);

    const row = document.createElement('div');
    row.className = 'evercrest-button-row';

    const cancelBtn = createButton('Cancel', 'delete-save-cancel', () => {
      DeleteSaveConfirmation.hide();
      opts.onCancel();
    });
    row.appendChild(cancelBtn);

    const deleteBtn = createButton('Delete Forever', 'delete-save-confirm', () => {
      DeleteSaveConfirmation.hide();
      opts.onConfirm();
    });
    deleteBtn.classList.add('evercrest-button-danger');
    deleteBtn.setAttribute('aria-description', 'Permanently deletes this save slot');
    row.appendChild(deleteBtn);

    panel.appendChild(row);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    activeOverlay = overlay;

    const onKeydown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        DeleteSaveConfirmation.hide();
        opts.onCancel();
        document.removeEventListener('keydown', onKeydown);
      }
    };
    document.addEventListener('keydown', onKeydown);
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
