import Box from '@mui/material/Box';
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { APP_BAR_OFFSET } from '../layout/PageContainer';
import { useDevicePreference } from './useDevicePreference';

/**
 * How much an arrow key moves the divider, and with Shift held.
 */
const STEP = 16;
const BIG_STEP = 64;

export interface SidePanelLayoutProps {
  /**
   * The rest of the page, beside the panel.
   */
  children: ReactNode;
  defaultWidth?: number;
  /**
   * The widest the panel gets, as a share of the screen.
   */
  maxShare?: number;
  minWidth?: number;
  /**
   * What the panel at the left edge of the screen shows. Without one, the page
   * takes the whole width, and it keeps its place (and its state) when the
   * panel comes or goes.
   */
  panel?: ReactNode;
  /**
   * The element that scrolls the panel.
   */
  panelRef?: Ref<HTMLElement>;
  /**
   * The name of the divider that resizes the panel, for assistive technology.
   */
  resizeLabel: string;
  /**
   * Where the width the person chose is kept on this device.
   */
  storageKey: string;
}

/**
 * The screen split in two: a panel fixed at the left edge, which stays in place
 * while the page scrolls, and the page beside it. Dragging the divider between
 * them, or moving it with the arrow keys, resizes both; the width is kept on
 * this device, and a double click on the divider brings it back to the start.
 */
export function SidePanelLayout({
  panel,
  panelRef,
  children,
  resizeLabel,
  storageKey,
  defaultWidth = 400,
  minWidth = 300,
  maxShare = 0.5,
}: SidePanelLayoutProps): ReactNode {
  const panelId = useId();
  const dragRef = useRef<{ startWidth: number; startX: number } | null>(null);
  const [storedWidth, storeWidth] = useDevicePreference(storageKey, defaultWidth);
  const [dragWidth, setDragWidth] = useState<null | number>(null);
  const width = dragWidth ?? storedWidth;
  // Read on every resize, so the divider's values follow the screen.
  const screenWidth = useSyncExternalStore(subscribeToResize, readScreenWidth, () => 0);

  const maxWidth = (): number => Math.max(minWidth, Math.round(screenWidth * maxShare));
  const clamp = (value: number): number => Math.min(maxWidth(), Math.max(minWidth, value));
  // The screen may have shrunk since the width was chosen.
  const shownWidth = (): number => Math.round(clamp(width));

  const startDrag = (event: PointerEvent<HTMLElement>): void => {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, startWidth: shownWidth() };
    setDragWidth(dragRef.current.startWidth);
  };

  // A drag still going when the divider goes away (the screen got narrow, say)
  // is dropped, so it can't come back with the divider and follow the mouse.
  const cancelDragOnUnmount = useCallback(
    (): (() => void) => () => {
      dragRef.current = null;
      setDragWidth(null);
    },
    [],
  );

  const moveDrag = (event: PointerEvent<HTMLElement>): void => {
    if (dragRef.current) {
      setDragWidth(clamp(dragRef.current.startWidth + event.clientX - dragRef.current.startX));
    }
  };

  const endDrag = (): void => {
    if (dragRef.current && dragWidth !== null) {
      storeWidth(clamp(dragWidth));
    }

    dragRef.current = null;
    setDragWidth(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    const step = event.shiftKey ? BIG_STEP : STEP;
    const targets: Partial<Record<string, () => number>> = {
      ArrowLeft: () => shownWidth() - step,
      ArrowRight: () => shownWidth() + step,
      Home: () => minWidth,
      End: () => maxWidth(),
    };

    const target = targets[event.key];

    if (target) {
      event.preventDefault();
      storeWidth(clamp(target()));
    }
  };

  return (
    <Box sx={{ display: 'flex', flex: 1, alignItems: 'flex-start' }}>
      {panel !== undefined && panel !== null && (
        <Box
          sx={{
            position: 'sticky',
            top: APP_BAR_OFFSET,
            flexShrink: 0,
            height: `calc(100dvh - ${APP_BAR_OFFSET})`,
            width: `clamp(${minWidth}px, ${width}px, ${maxShare * 100}vw)`,
            borderRight: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
          }}
        >
          <Box
            component="aside"
            id={panelId}
            ref={panelRef}
            sx={{
              height: '100%',
              overflowY: 'auto',
              overscrollBehavior: 'contain',
            }}
          >
            {panel}
          </Box>
          <Box
            ref={cancelDragOnUnmount}
            role="separator"
            tabIndex={0}
            aria-label={resizeLabel}
            aria-controls={panelId}
            aria-orientation="vertical"
            aria-valuemin={minWidth}
            aria-valuemax={maxWidth()}
            aria-valuenow={Math.round(clamp(width))}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            onDoubleClick={() => storeWidth(defaultWidth)}
            onKeyDown={handleKeyDown}
            sx={{
              'position': 'absolute',
              'top': 0,
              'bottom': 0,
              'right': -6,
              'width': 12,
              'zIndex': 1,
              'cursor': 'col-resize',
              'touchAction': 'none',
              'outline': 'none',
              // The line that lights up where the divider is grabbed.
              '&::after': {
                content: '""',
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 5,
                width: 2,
                bgcolor: dragWidth === null ? 'transparent' : 'primary.main',
                transition: 'background-color 120ms',
              },
              '&:hover::after, &:focus-visible::after': {
                bgcolor: 'primary.main',
              },
            }}
          />
        </Box>
      )}
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          // No text gets selected while the divider is dragged across the page.
          userSelect: dragWidth === null ? undefined : 'none',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

function subscribeToResize(onChange: () => void): () => void {
  window.addEventListener('resize', onChange);

  return () => window.removeEventListener('resize', onChange);
}

function readScreenWidth(): number {
  return window.innerWidth;
}
