import { describe, expect, it } from 'vitest';

import { EntryHandover, HANDOVER_PAUSE_MS } from './entryHandover';

describe('EntryHandover', () => {
  describe('when the owner saves the number', () => {
    it('keeps the digits typed meanwhile for the next player', () => {
      const handover = new EntryHandover();

      handover.send('p1', 'p2');
      handover.hold('2', 10);

      expect(handover.heldFor('p2')).toEqual([{ at: 10, digit: '2' }]);
      expect(handover.heldFor('p3')).toEqual([]);
    });

    it('does not drop the keys after it', () => {
      const handover = new EntryHandover();

      handover.setDrafting('p1', true);
      handover.send('p1', 'p2');

      expect(handover.pass('p1', true, 'message', 0)).toBe(false);
      expect(handover.drop(1).dropped).toBe(false);
    });

    it('forgets the digits when saving fails', () => {
      const handover = new EntryHandover();

      handover.send('p1', 'p2');
      handover.hold('2', 10);
      handover.fail();

      expect(handover.heldFor('p2')).toEqual([]);
    });
  });

  describe('when the player submits while the owner types', () => {
    it('tells it interrupted a number and drops the keys for a moment', () => {
      const handover = new EntryHandover();

      handover.setDrafting('p1', true);

      expect(handover.pass('p1', true, 'message', 0)).toBe(true);
      expect(handover.drop(1)).toEqual({ dropped: true, message: null });
      expect(handover.drop(HANDOVER_PAUSE_MS).dropped).toBe(false);
    });
  });

  describe('when the player submits before the owner types', () => {
    it('gives the message with the first key dropped only', () => {
      const handover = new EntryHandover();

      expect(handover.pass('p1', true, 'message', 0)).toBe(false);
      expect(handover.drop(1)).toEqual({ dropped: true, message: 'message' });
      expect(handover.drop(2)).toEqual({ dropped: true, message: null });
    });
  });

  describe('when the turn is given to someone else', () => {
    it('does not drop the keys', () => {
      const handover = new EntryHandover();

      handover.pass('p1', false, 'message', 0);

      expect(handover.drop(1).dropped).toBe(false);
    });
  });
});
