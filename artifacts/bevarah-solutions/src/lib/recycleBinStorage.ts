import { supabase } from './supabase';

export type RecycleBinItemType = 'application' | 'document' | 'internship' | 'user' | 'inquiry';

export interface RecycleBinItem {
  id: string;
  item_type: RecycleBinItemType;
  original_id: string;
  title: string;
  subtitle?: string;
  data: any;
  deleted_by: string;
  deleted_at: string;
}

const LOCAL_STORAGE_RECYCLE_BIN_KEY = 'bevarah_recycle_bin';

// Helper to get from local storage
function getLocalRecycleBin(): RecycleBinItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_RECYCLE_BIN_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Failed to read recycle bin from localStorage:', err);
  }
  return [];
}

// Helper to save to local storage
function saveLocalRecycleBin(items: RecycleBinItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STORAGE_RECYCLE_BIN_KEY, JSON.stringify(items));
  } catch (err) {
    console.warn('Failed to save recycle bin to localStorage:', err);
  }
}

/**
 * Move an item to the Recycle Bin (saves to Supabase & localStorage)
 */
export async function moveToRecycleBin(
  payload: Omit<RecycleBinItem, 'id' | 'deleted_at'>
): Promise<RecycleBinItem> {
  const item: RecycleBinItem = {
    ...payload,
    id: `rb-${payload.item_type}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    deleted_at: new Date().toISOString(),
  };

  // 1. Try saving to Supabase
  try {
    await supabase.from('recycle_bin').insert([
      {
        id: item.id,
        item_type: item.item_type,
        original_id: String(item.original_id),
        title: item.title,
        subtitle: item.subtitle || null,
        data: item.data,
        deleted_by: item.deleted_by || 'Admin',
        deleted_at: item.deleted_at,
      },
    ]);
  } catch (err) {
    console.warn('Supabase recycle_bin insert note:', err);
  }

  // 2. Save locally
  const current = getLocalRecycleBin();
  current.unshift(item);
  saveLocalRecycleBin(current);

  return item;
}

/**
 * Fetch all items in the Recycle Bin
 */
export async function getRecycleBinItems(): Promise<RecycleBinItem[]> {
  let items: RecycleBinItem[] = [];
  let fetchedFromSupabase = false;

  try {
    const { data, error } = await supabase
      .from('recycle_bin')
      .select('*')
      .order('deleted_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      items = data.map((d: any) => ({
        id: d.id,
        item_type: d.item_type,
        original_id: d.original_id,
        title: d.title,
        subtitle: d.subtitle,
        data: d.data,
        deleted_by: d.deleted_by || 'Admin',
        deleted_at: d.deleted_at,
      }));
      fetchedFromSupabase = true;
      saveLocalRecycleBin(items);
    }
  } catch (err) {
    console.warn('Supabase recycle_bin query note:', err);
  }

  if (!fetchedFromSupabase) {
    items = getLocalRecycleBin();
  }

  return items;
}

/**
 * Permanently delete a single item from the Recycle Bin
 */
export async function permanentlyDeleteRecycleBinItem(id: string): Promise<boolean> {
  try {
    await supabase.from('recycle_bin').delete().eq('id', id);
  } catch (err) {
    console.warn('Supabase recycle_bin delete note:', err);
  }

  const current = getLocalRecycleBin();
  const updated = current.filter((item) => item.id !== id);
  saveLocalRecycleBin(updated);

  return true;
}

/**
 * Empty the entire Recycle Bin permanently
 */
export async function emptyRecycleBin(): Promise<boolean> {
  try {
    await supabase.from('recycle_bin').delete().neq('id', '___non_existent___');
  } catch (err) {
    console.warn('Supabase recycle_bin empty note:', err);
  }

  saveLocalRecycleBin([]);
  return true;
}

/**
 * SQL migration snippet for Supabase SQL Editor
 */
export const SUPABASE_RECYCLE_BIN_SQL = `
-- Create Recycle Bin Table
CREATE TABLE IF NOT EXISTS recycle_bin (
  id TEXT PRIMARY KEY,
  item_type TEXT NOT NULL, -- 'application' | 'document' | 'internship' | 'user'
  original_id TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  data JSONB NOT NULL,
  deleted_by TEXT DEFAULT 'Admin',
  deleted_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recycle_bin_type ON recycle_bin (item_type);
CREATE INDEX IF NOT EXISTS idx_recycle_bin_deleted_at ON recycle_bin (deleted_at);

ALTER TABLE recycle_bin ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all actions on recycle_bin" ON recycle_bin FOR ALL USING (true);
`.trim();
