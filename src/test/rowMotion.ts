import { onTestFinished, vi } from 'vitest';

export const ROW_HEIGHT = 48;

/**
 * Gives table rows the layout and the animations jsdom lacks, and tells how far
 * from its place each player's row starts to move.
 */
export function stubRowMotion(): {
  clear: () => void;
  /**
   * Leaves a player's row at this distance from its place, halfway through its
   * motion.
   */
  holdAt: (player: string, distance: number) => void;
  moves: () => Record<string, number>;
} {
  let started: Array<{ from: string; row: Element }> = [];
  const held = new Map<string, number>();
  const nameOf = (row: Element): string => /Player \d/.exec(row.textContent)?.[0] ?? '';
  const realStyle = window.getComputedStyle.bind(window);

  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function top(
    this: HTMLElement,
  ) {
    return this instanceof HTMLTableRowElement ? this.sectionRowIndex * ROW_HEIGHT : 0;
  });
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const distance = element instanceof HTMLTableRowElement ? held.get(nameOf(element)) : undefined;

    return distance === undefined
      ? realStyle(element, pseudo)
      : ({ transform: `matrix(1, 0, 0, 1, 0, ${distance})` } as CSSStyleDeclaration);
  });
  vi.stubGlobal(
    'DOMMatrixReadOnly',
    class {
      public m42: number;

      public constructor(transform: string) {
        this.m42 = Number(/, ([-\d.]+)\)$/.exec(transform)?.[1] ?? 0);
      }
    },
  );
  Element.prototype.animate = function animate(this: Element, keyframes) {
    started.push({ from: String((keyframes as Keyframe[])[0]?.['transform']), row: this });

    return { cancel: () => undefined, playState: 'running' } as unknown as Animation;
  };

  onTestFinished(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(Element.prototype, 'animate');
  });

  return {
    clear: () => {
      started = [];
    },
    holdAt: (player, distance) => held.set(player, distance),
    moves: () =>
      Object.fromEntries(
        started.map(({ from, row }) => [
          nameOf(row),
          Number(/^translateY\(([-\d.]+)px\)$/.exec(from)?.[1]),
        ]),
      ),
  };
}
