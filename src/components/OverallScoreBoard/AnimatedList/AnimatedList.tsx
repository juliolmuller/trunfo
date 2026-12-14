import { List } from '@mui/material';
import {
  type ReactElement,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';

import { type AnimatableElement, calculateBoundingBoxes, usePrevious } from '~/helpers';

export interface AnimatedListProps {
  children: ReactElement | ReactElement[];
}

type BoundingBox = ReturnType<typeof calculateBoundingBoxes>;

function toAnimatableElements(children: ReactElement | ReactElement[]): AnimatableElement[] {
  const elements = Array.isArray(children) ? children : [children];

  return elements.map((element) => ({
    key: element.key ?? '',
    ref: (element.props as { ref?: RefObject<HTMLElement | null> }).ref ?? null,
  }));
}

export function AnimatedList({ children }: AnimatedListProps): ReactNode {
  const [prevBoundingBox, setPrevBoundingBox] = useState<BoundingBox>(() => new Map());
  const [boundingBox, setBoundingBox] = useState<BoundingBox>(() => new Map());
  const prevChildren = usePrevious(children);

  useLayoutEffect(() => {
    // Measure the DOM after render to animate layout changes (FLIP technique).
    // eslint-disable-next-line @eslint-react/set-state-in-effect
    setBoundingBox(calculateBoundingBoxes(toAnimatableElements(children)));
  }, [children]);

  useLayoutEffect(() => {
    if (prevChildren) {
      // Store the previous layout boxes so the animation effect can compare them.
      // eslint-disable-next-line @eslint-react/set-state-in-effect
      setPrevBoundingBox(calculateBoundingBoxes(toAnimatableElements(prevChildren)));
    }
  }, [prevChildren]);

  useEffect(() => {
    const hasPrevBoundingBox = Object.keys(prevBoundingBox).length;
    const childrenArray = toAnimatableElements(children);

    if (prevBoundingBox && hasPrevBoundingBox) {
      childrenArray.forEach((child) => {
        if (!child.ref?.current) {
          return;
        }

        const domNode = child.ref.current;
        const firstBoxTop = prevBoundingBox.get(child.key)?.top ?? 0;
        const lastBoxTop = boundingBox.get(child.key)?.top ?? 0;
        const changeInY = firstBoxTop - lastBoxTop;

        if (changeInY) {
          requestAnimationFrame(() => {
            // Before the DOM paints, invert child to old position
            domNode.style.transform = `translateY(${changeInY}px)`;
            domNode.style.transition = 'transform 0s';
            requestAnimationFrame(() => {
              // After the previous frame, remove the transition to play the animation
              domNode.style.transform = '';
              domNode.style.transition = 'transform 500ms';
            });
          });
        }
      });
    }
  }, [boundingBox, prevBoundingBox, children]);

  return <List dense>{children}</List>;
}
