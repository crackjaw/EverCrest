import type { CharacterClassId, ClassDefinition } from '@/data/types';
import { t } from '@/i18n/i18n';

interface ShowOptions {
  availableClasses: ClassDefinition[];
  onCancel: () => void;
  onCreate: (classId: CharacterClassId, characterName: string) => void;
}

const NAME_PATTERN = /^[A-Z][A-Za-z']{2,15}$/;
const RESERVED_NAMES = new Set(['Admin', 'GM', 'Anonymous']);

let activeOverlay: HTMLElement | null = null;

function validateName(name: string): string | null {
  if (name.length < 3) return 'Name must be at least 3 characters.';
  if (name.length > 16) return 'Name must be at most 16 characters.';
  if (!NAME_PATTERN.test(name)) {
    return "Name must start with a capital letter and contain only letters and apostrophes.";
  }
  if (name.includes("''")) return 'Name cannot contain consecutive apostrophes.';
  if (RESERVED_NAMES.has(name)) return 'That name is reserved.';
  return null;
}

export const CharacterCreatorOverlay = {
  show(opts: ShowOptions): void {
    if (activeOverlay) return;

    let selectedClassId: CharacterClassId | null = null;
    let nameError: string | null = null;

    const overlay = document.createElement('div');
    overlay.id = 'character-creator-overlay';
    overlay.className = 'evercrest-modal-blocker';
    overlay.setAttribute('data-testid', 'character-creator-overlay');

    const panel = document.createElement('div');
    panel.className = 'evercrest-modal-panel evercrest-character-creator';

    const heading = document.createElement('h2');
    heading.textContent = t('character_creator.title');
    panel.appendChild(heading);

    const cards = document.createElement('div');
    cards.className = 'evercrest-class-cards';
    opts.availableClasses.forEach((cls) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'evercrest-class-card';
      card.setAttribute('data-testid', `class-card-${cls.id}`);
      card.dataset.classId = cls.id;

      const name = document.createElement('div');
      name.className = 'evercrest-class-name';
      name.textContent = cls.name;
      card.appendChild(name);

      const primaryStat = document.createElement('div');
      primaryStat.className = 'evercrest-class-stat';
      primaryStat.textContent = cls.primaryStat.toUpperCase();
      card.appendChild(primaryStat);

      const desc = document.createElement('div');
      desc.className = 'evercrest-class-desc';
      desc.textContent = cls.description;
      card.appendChild(desc);

      card.addEventListener('click', () => {
        selectedClassId = cls.id;
        cards.querySelectorAll('.evercrest-class-card').forEach((el) => {
          el.classList.toggle('selected', el === card);
        });
        updateCreateButton();
      });
      cards.appendChild(card);
    });
    panel.appendChild(cards);

    const nameRow = document.createElement('div');
    nameRow.className = 'evercrest-name-row';
    const nameLabel = document.createElement('label');
    nameLabel.textContent = t('character_creator.name_label');
    nameLabel.setAttribute('for', 'character-name-input');
    nameRow.appendChild(nameLabel);

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.id = 'character-name-input';
    nameInput.maxLength = 16;
    nameInput.setAttribute('data-testid', 'character-name-input');
    nameRow.appendChild(nameInput);

    const errorEl = document.createElement('div');
    errorEl.className = 'evercrest-name-error';
    errorEl.setAttribute('data-testid', 'character-name-error');
    nameRow.appendChild(errorEl);

    panel.appendChild(nameRow);

    const buttonRow = document.createElement('div');
    buttonRow.className = 'evercrest-button-row';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.textContent = t('character_creator.cancel');
    cancelBtn.setAttribute('data-testid', 'character-creator-cancel');
    cancelBtn.addEventListener('click', () => {
      CharacterCreatorOverlay.hide();
      opts.onCancel();
    });
    buttonRow.appendChild(cancelBtn);

    const createBtn = document.createElement('button');
    createBtn.type = 'button';
    createBtn.textContent = t('character_creator.create');
    createBtn.setAttribute('data-testid', 'character-creator-create');
    createBtn.disabled = true;
    createBtn.addEventListener('click', () => {
      if (!selectedClassId) return;
      const name = nameInput.value.trim();
      const err = validateName(name);
      if (err) {
        errorEl.textContent = err;
        return;
      }
      CharacterCreatorOverlay.hide();
      opts.onCreate(selectedClassId, name);
    });
    buttonRow.appendChild(createBtn);
    panel.appendChild(buttonRow);

    function updateCreateButton(): void {
      const trimmed = nameInput.value.trim();
      nameError = validateName(trimmed);
      errorEl.textContent = nameError ?? '';
      createBtn.disabled = !selectedClassId || nameError !== null;
    }

    nameInput.addEventListener('input', updateCreateButton);

    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    activeOverlay = overlay;
    nameInput.focus();
  },

  hide(): void {
    if (activeOverlay) {
      activeOverlay.remove();
      activeOverlay = null;
    }
  },
};
