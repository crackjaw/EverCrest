import { t } from '@/i18n/i18n';

let activeOverlay: HTMLElement | null = null;

export const CreditsOverlay = {
  show(): void {
    if (activeOverlay) return;

    const overlay = document.createElement('div');
    overlay.id = 'credits-overlay';
    overlay.className = 'evercrest-modal-blocker';
    overlay.setAttribute('data-testid', 'credits-overlay');

    const panel = document.createElement('div');
    panel.className = 'evercrest-modal-panel evercrest-credits-panel';

    const heading = document.createElement('h2');
    heading.textContent = t('credits.title');
    panel.appendChild(heading);

    const body = document.createElement('div');
    body.className = 'evercrest-credits-body';
    body.innerText = t('credits.body');
    panel.appendChild(body);

    const buttonRow = document.createElement('div');
    buttonRow.className = 'evercrest-button-row';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = t('credits.close');
    closeBtn.setAttribute('data-testid', 'credits-close');
    closeBtn.addEventListener('click', () => CreditsOverlay.hide());
    buttonRow.appendChild(closeBtn);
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
