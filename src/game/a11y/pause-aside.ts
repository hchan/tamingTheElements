/**
 * A paused player looking at something on the page behind the pause dialog (the Training panel). The dialog is hidden but not
 * closed, so the fight stays paused; `target` becomes the modal, which is what the pad's menu keys move in (ui/pad-nav).
 */
export interface PauseAside {
  readonly root: HTMLElement;
  /** Puts the dialog and `target` back as they were. */
  end(): void;
}

const MODAL = ['role', 'aria-modal', 'aria-label'] as const;

export function pauseAside(backdrop: HTMLElement, target: HTMLElement, onBack: () => void): PauseAside {
  const was = MODAL.map((name) => [name, target.getAttribute(name)] as const);
  target.setAttribute('role', 'dialog');
  target.setAttribute('aria-modal', 'true');
  // A dialog needs a name; a panel that has its own keeps it.
  if (!target.hasAttribute('aria-label') && !target.hasAttribute('aria-labelledby')) target.setAttribute('aria-label', 'Options');
  const back = document.createElement('button');
  back.type = 'button';
  back.id = 'pauseBack';
  back.className = 'menuButton';
  back.textContent = 'Back to pause menu';
  // A screen that re-renders its rows leaves a kept child alone (training-panel-view).
  back.dataset['keep'] = '';
  back.addEventListener('click', onBack);
  target.append(back);
  backdrop.inert = true;
  backdrop.style.display = 'none';
  target.querySelector<HTMLElement>('button:not([disabled])')?.focus();
  return {
    root: target,
    end() {
      back.remove();
      for (const [name, value] of was) {
        if (value === null) target.removeAttribute(name);
        else target.setAttribute(name, value);
      }
      backdrop.inert = false;
      backdrop.style.display = '';
    },
  };
}
