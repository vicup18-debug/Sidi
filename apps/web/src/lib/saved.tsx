"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { readStored, writeStored } from "./storage";

/**
 * Saved items live in this browser for now. The API has a saved_items table;
 * switch to it once shoppers can sign in, so saves follow them across devices.
 */
interface SavedContextValue {
  savedIds: string[];
  isSaved: (productId: string) => boolean;
  toggle: (productId: string) => void;
}

const STORAGE_KEY = "sidi.saved.v1";
const SavedContext = createContext<SavedContextValue | null>(null);

export function SavedProvider({ children }: { children: ReactNode }) {
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSavedIds(readStored<string[]>(STORAGE_KEY, []));
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) writeStored(STORAGE_KEY, savedIds);
  }, [savedIds, ready]);

  const value = useMemo<SavedContextValue>(
    () => ({
      savedIds,
      isSaved: (productId) => savedIds.includes(productId),
      toggle: (productId) =>
        setSavedIds((current) =>
          current.includes(productId) ? current.filter((id) => id !== productId) : [productId, ...current],
        ),
    }),
    [savedIds],
  );

  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSaved(): SavedContextValue {
  const context = useContext(SavedContext);
  if (!context) throw new Error("useSaved must be used inside <SavedProvider>");
  return context;
}
