import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';

interface TableOrderApi {
  /**
   * Runs a table reorder and marks the table busy until it settles.
   */
  reorder: <T>(action: () => Promise<T>) => Promise<T>;
  /**
   * Whether a reorder is still being saved, so a deal can't start from an
   * intermediate order while a long move goes in hops (D19).
   */
  reordering: boolean;
}

const TableOrderContext = createContext<TableOrderApi>({
  reorder: (action) => action(),
  reordering: false,
});

export function TableOrderProvider({ children }: { children: ReactNode }): ReactNode {
  const [active, setActive] = useState(0);
  const reorder = useCallback(async <T,>(action: () => Promise<T>): Promise<T> => {
    setActive((count) => count + 1);

    try {
      return await action();
    } finally {
      setActive((count) => count - 1);
    }
  }, []);
  const value = useMemo(() => ({ reorder, reordering: active > 0 }), [active, reorder]);

  return <TableOrderContext value={value}>{children}</TableOrderContext>;
}

export function useTableOrder(): TableOrderApi {
  return useContext(TableOrderContext);
}
