import { useCallback, useRef, useState } from 'react';

/**
 * Which of a component's dialogs is open. Each opening is a new instance, so an
 * action started in one can close it when it finishes (`closer`) without
 * closing a dialog opened after it, even one with the same key.
 */
export function useDialog<Key extends string>(): {
  close: () => void;
  closer: () => () => void;
  dialog: Key | null;
  open: (key: Key) => void;
} {
  const [dialog, setDialog] = useState<Key | null>(null);
  const instance = useRef(0);

  const open = useCallback((key: Key) => {
    instance.current += 1;
    setDialog(key);
  }, []);

  const close = useCallback(() => {
    instance.current += 1;
    setDialog(null);
  }, []);

  const closer = useCallback(() => {
    const opened = instance.current;

    return () => {
      if (instance.current === opened) {
        close();
      }
    };
  }, [close]);

  return { dialog, open, close, closer };
}
