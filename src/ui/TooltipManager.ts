export class TooltipManager {
  private el: HTMLElement | null = null;

  show(content: string | HTMLElement, anchor: HTMLElement): void {
    this.hide();
    const tip = document.createElement('div');
    tip.className = 'evercrest-tooltip';
    tip.setAttribute('role', 'tooltip');
    if (typeof content === 'string') {
      tip.textContent = content;
    } else {
      tip.appendChild(content);
    }
    document.body.appendChild(tip);

    const anchorRect = anchor.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const left = Math.min(window.innerWidth - tipRect.width - 8, Math.max(4, anchorRect.left));
    const top = anchorRect.bottom + 4;
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
    this.el = tip;
  }

  hide(): void {
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
  }

  attach(anchor: HTMLElement, contentFactory: () => string | HTMLElement): () => void {
    const onEnter = (): void => this.show(contentFactory(), anchor);
    const onLeave = (): void => this.hide();
    anchor.addEventListener('pointerenter', onEnter);
    anchor.addEventListener('pointerleave', onLeave);
    return () => {
      anchor.removeEventListener('pointerenter', onEnter);
      anchor.removeEventListener('pointerleave', onLeave);
    };
  }
}
