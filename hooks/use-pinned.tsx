import { create } from "zustand";

const PINNED_ITEMS_KEY = "sidebar-pinned-items";

function readPinnedItems(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(PINNED_ITEMS_KEY);
    if (!raw) return {};

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const result: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (value === true) result[key] = true;
    }
    return result;
  } catch (error) {
    console.error("Failed to load pinned state:", error);
    return {};
  }
}

function writePinnedItems(pinned: Record<string, boolean>): void {
  try {
    localStorage.setItem(PINNED_ITEMS_KEY, JSON.stringify(pinned));
  } catch (error) {
    console.error("Failed to save pinned state:", error);
  }
}

interface PinnedStore {
  pinned: Record<string, boolean>;
  isLoaded: boolean;
  loadPinned: () => void;
  togglePin: (id: string) => void;
}

export const usePinned = create<PinnedStore>((set, get) => ({
  pinned: {},
  isLoaded: false,
  // Called from client effects, never during server rendering.
  loadPinned: () => {
    if (get().isLoaded) return;
    set({ pinned: readPinnedItems(), isLoaded: true });
  },
  togglePin: (id) => {
    const base = get().isLoaded ? get().pinned : readPinnedItems();
    const next = { ...base };
    if (next[id]) {
      delete next[id];
    } else {
      next[id] = true;
    }
    set({ pinned: next, isLoaded: true });
    writePinnedItems(next);
  },
}));
