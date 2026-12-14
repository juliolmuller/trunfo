import { type Key, type RefObject } from 'react';

export interface AnimatableElement {
  key: Key;
  ref: null | RefObject<HTMLElement | null>;
}

export function calculateBoundingBoxes<T extends AnimatableElement>(
  children: T[],
): Map<Key, DOMRect> {
  const boundingBoxes = new Map<Key, DOMRect>();

  children.forEach((child) => {
    const domNode = child.ref?.current;
    const nodeBoundingBox = domNode?.getBoundingClientRect();

    if (nodeBoundingBox && child.key) {
      boundingBoxes.set(child.key, nodeBoundingBox);
    }
  });

  return boundingBoxes;
}
