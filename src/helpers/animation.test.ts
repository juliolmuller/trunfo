import { type RefObject } from 'react';
import { describe, expect, it } from 'vitest';

import { calculateBoundingBoxes } from './animation';

function buildRef(top: null | number): RefObject<HTMLElement | null> {
  return {
    current:
      top === null
        ? null
        : ({
            getBoundingClientRect: () => ({ top }) as DOMRect,
          } as unknown as HTMLElement),
  };
}

describe('calculateBoundingBoxes', () => {
  describe('when every child is mounted and has a key', () => {
    it('maps each key to its bounding box', () => {
      const boxes = calculateBoundingBoxes([
        { key: 'first', ref: buildRef(10) },
        { key: 'second', ref: buildRef(80) },
      ]);

      expect(boxes.size).toBe(2);
      expect(boxes.get('first')?.top).toBe(10);
      expect(boxes.get('second')?.top).toBe(80);
    });
  });

  describe('when a child has no mounted element', () => {
    it('skips that child', () => {
      const boxes = calculateBoundingBoxes([
        { key: 'mounted', ref: buildRef(10) },
        { key: 'unmounted', ref: buildRef(null) },
        { key: 'missing', ref: null },
      ]);

      expect(boxes.size).toBe(1);
      expect(boxes.has('unmounted')).toBe(false);
      expect(boxes.has('missing')).toBe(false);
    });
  });

  describe('when a child has an empty key', () => {
    it('skips that child', () => {
      const boxes = calculateBoundingBoxes([{ key: '', ref: buildRef(10) }]);

      expect(boxes.size).toBe(0);
    });
  });
});
