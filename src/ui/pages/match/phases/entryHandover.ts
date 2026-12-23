import { useLayoutEffect, useRef, useState } from 'react';

import { useFeedback } from '../../../components/Feedback';
import { t } from '../../../i18n/t';
import { type MatchView } from '../types';

/**
 * How long the keys are dropped after someone else's value passed the entry on.
 */
export const HANDOVER_PAUSE_MS = 1000;

export interface HeldDigit {
  at: number;
  digit: string;
}

/**
 * A number being saved, and the player expected to come after it.
 */
export interface SentEntry {
  from: string;
  to: null | string;
  value: number;
}

/**
 * Keeps what the owner types with the player it was meant for, while the entry
 * passes from one player to the next. Players also submit from their phones, so
 * it can pass on in the middle of a number.
 */
export class EntryHandover {
  #drafting: null | string = null;
  #held: HeldDigit[] = [];
  #paused: { message: string; told: boolean; until: number } | null = null;
  #sent: null | SentEntry = null;

  /**
   * Notes whether a number is being entered for the player.
   */
  public setDrafting(playerId: string, drafting: boolean): void {
    this.#drafting = drafting ? playerId : null;
  }

  /**
   * `value` is being saved for `from`, and the entry is expected to pass to
   * `to`. Returns what to give `fail` if it isn't saved.
   */
  public send(from: string, to: null | string, value: number): SentEntry {
    const sent = { from, to, value };

    this.#sent = sent;
    this.#held = [];

    return sent;
  }

  /**
   * The number was not saved, so the entry stays where it is. It does nothing
   * when the entry already passed on, so a late failure keeps the digits held
   * since then.
   */
  public fail(sent: SentEntry): void {
    if (this.#sent !== sent) {
      return;
    }

    this.#sent = null;
    this.#held = [];
  }

  /**
   * Keeps a digit typed while the last number is being saved.
   */
  public hold(digit: string, at: number): void {
    this.#held.push({ at, digit });
  }

  /**
   * The digits already typed for the player, unless the entry passed to them
   * because of someone else's value.
   */
  public heldFor(
    playerId: string,
    registeredFor: (playerId: string) => null | number,
  ): readonly HeldDigit[] {
    const sent = this.#sent;

    return sent?.to === playerId && registeredFor(sent.from) === sent.value ? this.#held : [];
  }

  /**
   * The entry left `from`, with `registered` as their value. When it isn't the
   * one sent from here, it came from someone else, even with a save on its way,
   * and the keys are dropped for a moment. Returns whether that interrupted a
   * number.
   */
  public pass(from: string, registered: null | number, message: string, now: number): boolean {
    const theirs =
      registered !== null && !(this.#sent?.from === from && this.#sent.value === registered);
    const interrupted = theirs && this.#drafting === from;

    this.#sent = null;
    this.#held = [];

    if (theirs) {
      this.#paused = { message, told: interrupted, until: now + HANDOVER_PAUSE_MS };
    }

    return interrupted;
  }

  /**
   * Whether to drop a key pressed now, and the message about it the first time.
   */
  public drop(now: number): { dropped: boolean; message: null | string } {
    if (!this.#paused || now >= this.#paused.until) {
      return { dropped: false, message: null };
    }

    const message = this.#paused.told ? null : this.#paused.message;

    this.#paused.told = true;

    return { dropped: true, message };
  }
}

/**
 * Follows the entry from player to player on the owner's screen.
 */
export function useEntryHandover(
  view: MatchView,
  targetId: null | string,
  registeredFor: (playerId: string) => null | number,
): EntryHandover {
  const { notify } = useFeedback();
  const [handover] = useState(() => new EntryHandover());
  const previous = useRef(targetId);

  // Before the next key can arrive, and after the next entry took the digits
  // held for it.
  useLayoutEffect(() => {
    const from = previous.current;

    previous.current = targetId;

    if (from === null || from === targetId) {
      return;
    }

    const name = view.playerById(from)?.name ?? '';
    const next = targetId ? view.playerById(targetId)?.name : undefined;
    const message = next
      ? t('keyboard.interrupted', { name, next })
      : t('keyboard.interruptedLast', { name });

    if (handover.pass(from, registeredFor(from), message, Date.now())) {
      notify(message);
    }
  });

  return handover;
}
