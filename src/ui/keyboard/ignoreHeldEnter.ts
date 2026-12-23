import { type KeyboardEvent } from 'react';

/**
 * Makes holding Enter count as one press. Otherwise its repeats would save a
 * dialog as it opens or, once it closed, press the button that got the focus.
 */
export function ignoreHeldEnter(event: KeyboardEvent): void {
  if (event.key === 'Enter' && event.repeat) {
    event.preventDefault();
  }
}
