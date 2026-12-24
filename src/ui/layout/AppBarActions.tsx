import Box from '@mui/material/Box';
import { createContext, type ReactNode, useContext, useState } from 'react';
import { createPortal } from 'react-dom';

type SetSlot = (slot: HTMLElement | null) => void;

const SlotContext = createContext<HTMLElement | null>(null);
const SetSlotContext = createContext<SetSlot>(() => undefined);

/**
 * Lets the page on screen add actions of its own to the top bar.
 */
export function AppBarActionsProvider({ children }: { children: ReactNode }): ReactNode {
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  return (
    <SetSlotContext value={setSlot}>
      <SlotContext value={slot}>{children}</SlotContext>
    </SetSlotContext>
  );
}

/**
 * Where the page's actions go in the top bar. It takes no room while empty.
 */
export function AppBarActionsSlot(): ReactNode {
  return <Box ref={useContext(SetSlotContext)} sx={{ display: 'contents' }} />;
}

/**
 * Shows its children in the top bar, while the page that renders it is open.
 */
export function AppBarActions({ children }: { children: ReactNode }): ReactNode {
  const slot = useContext(SlotContext);

  return slot && createPortal(children, slot);
}
