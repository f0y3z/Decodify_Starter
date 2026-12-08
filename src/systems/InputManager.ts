/**
 * One global input abstraction: keyboard today, touch (and whatever you add)
 * behind the same intents, including Thunder Monkey's combat skills.
 */

const LEFT_KEYS = ['ArrowLeft', 'KeyA'];
const RIGHT_KEYS = ['ArrowRight', 'KeyD'];
const DOWN_KEYS = ['ArrowDown', 'KeyS'];
const JUMP_KEYS = ['Space', 'KeyZ', 'KeyW', 'ArrowUp'];
const HAMMER_KEYS = ['KeyJ', 'KeyX'];
const THUNDER_KEYS = ['KeyK', 'KeyC'];
const ULTIMATE_KEYS = ['KeyL', 'KeyQ'];

const CAPTURED = new Set([
  ...LEFT_KEYS,
  ...RIGHT_KEYS,
  ...DOWN_KEYS,
  ...JUMP_KEYS,
  ...HAMMER_KEYS,
  ...THUNDER_KEYS,
  ...ULTIMATE_KEYS,
]);

function isTextEntryTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
}

class InputManager {
  private held = new Set<string>();
  private jumpQueued = false;
  private hammerQueued = false;
  private thunderQueued = false;
  private ultimateQueued = false;
  private locked = false;
  private touch = { left: false, right: false, jump: false };

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  /** Temporarily lock game input (e.g. during PersuasionScene chat). */
  setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) {
      this.held.clear();
      this.clearTransient();
    }
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (this.locked || isTextEntryTarget(event.target)) return;

    if (CAPTURED.has(event.code)) {
      event.preventDefault();
      if (event.repeat) return;
      this.held.add(event.code);
      if (JUMP_KEYS.includes(event.code)) this.jumpQueued = true;
      if (HAMMER_KEYS.includes(event.code)) this.hammerQueued = true;
      if (THUNDER_KEYS.includes(event.code)) this.thunderQueued = true;
      if (ULTIMATE_KEYS.includes(event.code)) this.ultimateQueued = true;
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (isTextEntryTarget(event.target)) return;
    if (CAPTURED.has(event.code)) {
      event.preventDefault();
      this.held.delete(event.code);
    }
  };

  private onBlur = (): void => {
    this.held.clear();
    this.touch.left = this.touch.right = this.touch.jump = false;
  };

  get left(): boolean {
    return !this.locked && (this.touch.left || LEFT_KEYS.some((k) => this.held.has(k)));
  }

  get right(): boolean {
    return !this.locked && (this.touch.right || RIGHT_KEYS.some((k) => this.held.has(k)));
  }

  get down(): boolean {
    return !this.locked && DOWN_KEYS.some((k) => this.held.has(k));
  }

  /** True while a jump button is held — used for variable jump height. */
  get jumpHeld(): boolean {
    return !this.locked && (this.touch.jump || JUMP_KEYS.some((k) => this.held.has(k)));
  }

  consumeJump(): boolean {
    if (this.locked || !this.jumpQueued) return false;
    this.jumpQueued = false;
    return true;
  }

  consumeHammer(): boolean {
    if (this.locked || !this.hammerQueued) return false;
    this.hammerQueued = false;
    return true;
  }

  consumeThunder(): boolean {
    if (this.locked || !this.thunderQueued) return false;
    this.thunderQueued = false;
    return true;
  }

  consumeUltimate(): boolean {
    if (this.locked || !this.ultimateQueued) return false;
    this.ultimateQueued = false;
    return true;
  }

  /** Called by on-screen touch buttons or UI skill buttons. */
  setTouch(action: 'left' | 'right' | 'jump', down: boolean): void {
    this.touch[action] = down;
    if (action === 'jump' && down) this.jumpQueued = true;
  }

  queueSkill(skill: 'hammer' | 'thunder' | 'ultimate'): void {
    if (this.locked) return;
    if (skill === 'hammer') this.hammerQueued = true;
    else if (skill === 'thunder') this.thunderQueued = true;
    else this.ultimateQueued = true;
  }

  /** Drop transient state between levels so a held key does not leak. */
  clearTransient(): void {
    this.jumpQueued = false;
    this.hammerQueued = false;
    this.thunderQueued = false;
    this.ultimateQueued = false;
  }

  destroy(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}

export const input = new InputManager();
