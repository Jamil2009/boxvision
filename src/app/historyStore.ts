import { addEntry, parseHistory, type HistoryEntry } from '../core/history';

const STORAGE_KEY = 'boxvision.history.v1';

export function loadHistory(): HistoryEntry[] {
  try {
    return parseHistory(localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

let lastSaveOk = true;

function save(entries: HistoryEntry[]): HistoryEntry[] {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    lastSaveOk = true;
  } catch {
    // Quota or private mode: history lasts for this visit only.
    lastSaveOk = false;
  }
  return entries;
}

/** Whether the last write reached storage (false: quota full or private mode). */
export const historySaved = (): boolean => lastSaveOk;

export const saveRound = (entry: HistoryEntry): HistoryEntry[] =>
  save(addEntry(loadHistory(), entry));

export const deleteRound = (id: string): HistoryEntry[] =>
  save(loadHistory().filter((e) => e.id !== id));

export const clearHistory = (): HistoryEntry[] => save([]);

/** Replaces the whole history (after merging an imported backup). */
export const replaceHistory = (entries: HistoryEntry[]): HistoryEntry[] => save(entries);
