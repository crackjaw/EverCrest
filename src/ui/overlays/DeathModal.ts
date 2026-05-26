export const DEATH_MODAL_SAFETY_TIMER_MS = 10_000;

export interface DeathModalOptions {
  debtAdded: number;
  onRespawn: () => void;
}

export class DeathModal {
  private el: HTMLElement | null = null;
  private safetyTimer: number | null = null;

  show(opts: DeathModalOptions): void {
    if (this.el) return;

    const overlay = document.createElement('div');
    overlay.className = 'evercrest-modal-blocker';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-labelledby', 'death-modal-title');
    overlay.setAttribute('data-testid', 'death-modal');

    const panel = document.createElement('div');
    panel.className = 'evercrest-modal-panel evercrest-death-modal';

    const heading = document.createElement('h2');
    heading.id = 'death-modal-title';
    heading.textContent = 'You have died.';
    panel.appendChild(heading);

    const messageEl = document.createElement('p');
    messageEl.textContent = `XP debt: ${opts.debtAdded.toLocaleString()}.`;
    panel.appendChild(messageEl);

    const buttonRow = document.createElement('div');
    buttonRow.className = 'evercrest-button-row';

    const respawnBtn = document.createElement('button');
    respawnBtn.type = 'button';
    respawnBtn.textContent = 'Respawn';
    respawnBtn.setAttribute('data-testid', 'death-modal-respawn');
    respawnBtn.addEventListener('click', () => {
      this.hide();
      opts.onRespawn();
    });
    buttonRow.appendChild(respawnBtn);

    panel.appendChild(buttonRow);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    this.el = overlay;

    // Safety auto-resume timer
    this.safetyTimer = window.setTimeout(() => {
      this.hide();
      opts.onRespawn();
    }, DEATH_MODAL_SAFETY_TIMER_MS);

    respawnBtn.focus();
  }

  hide(): void {
    if (this.safetyTimer !== null) {
      clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
  }

  isShowing(): boolean {
    return this.el !== null;
  }
}
