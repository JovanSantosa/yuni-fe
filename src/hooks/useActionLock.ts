"use client";

import { useCallback, useRef, useState } from "react";

interface RunActionOptions {
  key?: string;
  /** Keep the key locked after resolving (useful for redirects/navigation so the button stays disabled). */
  keepLockedOnSuccess?: boolean;
}

/**
 * Synchronous in-flight action lock + reactive busy state.
 * Prevents double-clicks inside the same render frame (via ref) AND keeps UI buttons disabled until async work + data refreshes settle.
 */
export function useActionLock() {
  const activeKeysRef = useRef<Set<string>>(new Set());
  const [activeKeys, setActiveKeys] = useState<string[]>([]);

  const isLocked = useCallback(
    (key = "default") => activeKeys.includes(key),
    [activeKeys]
  );

  const isAnyLocked = activeKeys.length > 0;

  const run = useCallback(
    async <T>(
      fn: () => Promise<T>,
      options?: RunActionOptions
    ): Promise<T | undefined> => {
      const key = options?.key ?? "default";
      if (activeKeysRef.current.has(key)) {
        return undefined;
      }

      activeKeysRef.current.add(key);
      setActiveKeys(Array.from(activeKeysRef.current));

      let succeeded = false;
      try {
        const result = await fn();
        succeeded = true;
        return result;
      } finally {
        if (!(succeeded && options?.keepLockedOnSuccess)) {
          activeKeysRef.current.delete(key);
          setActiveKeys(Array.from(activeKeysRef.current));
        }
      }
    },
    []
  );

  return { run, isLocked, isAnyLocked };
}
