import { supabase } from './supabase';

export interface ContactInquiryRecord {
  id: number | string;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: 'new' | 'contacted' | 'resolved' | 'archived';
  notes?: string;
  created_at: string;
}

const LOCAL_STORAGE_KEY = 'bevarah_inquiries';

/**
 * Check if the 'client_inquiries' table exists and is active in Supabase
 */
export async function checkClientInquiriesTableStatus(): Promise<{
  exists: boolean;
  count: number;
  tableName: string;
  error?: string;
}> {
  try {
    const { data, error } = await supabase
      .from('client_inquiries')
      .select('id', { count: 'exact' });

    if (!error) {
      return { exists: true, count: data?.length || 0, tableName: 'client_inquiries' };
    }

    const errMsg = error.message || '';
    return { exists: false, count: 0, tableName: 'client_inquiries', error: errMsg };
  } catch (err: any) {
    return { exists: false, count: 0, tableName: 'client_inquiries', error: err?.message };
  }
}

/**
 * Get all inquiries merged from Supabase 'client_inquiries' table and LocalStorage backup
 */
export async function getInquiries(): Promise<ContactInquiryRecord[]> {
  let dbItems: ContactInquiryRecord[] = [];

  let dbSuccess = false;
  // 1. Fetch from 'client_inquiries' (matches Website module name)
  try {
    const { data, error } = await supabase
      .from('client_inquiries')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error) {
      dbSuccess = true;
      dbItems = (data || []) as ContactInquiryRecord[];
    }
  } catch (err) {
    console.warn('Supabase inquiries load note:', err);
  }

  if (dbSuccess) {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(dbItems));
    } catch {
      // ignore quota errors
    }
    return dbItems;
  }

  // 2. Fallback to LocalStorage only if database query failed
  let localItems: ContactInquiryRecord[] = [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      localItems = JSON.parse(raw);
    }
  } catch {
    localItems = [];
  }

  return localItems.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

/**
 * Save a new inquiry to Supabase 'client_inquiries', API server, and LocalStorage
 */
export async function saveInquiry(data: {
  name: string;
  email: string;
  phone: string;
  message: string;
}): Promise<{ success: boolean; data: ContactInquiryRecord; error?: string }> {
  const newRecord: ContactInquiryRecord = {
    id: Date.now(),
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    phone: data.phone.trim(),
    message: data.message.trim(),
    status: 'new',
    notes: '',
    created_at: new Date().toISOString(),
  };

  const payload = {
    name: newRecord.name,
    email: newRecord.email,
    phone: newRecord.phone,
    message: newRecord.message,
    status: 'new',
    created_at: newRecord.created_at,
  };

  // 1. Insert into Supabase table 'client_inquiries'
  try {
    const { data: inserted, error } = await supabase
      .from('client_inquiries')
      .insert([payload])
      .select()
      .single();

    if (!error && inserted) {
      newRecord.id = inserted.id;
    }
  } catch (err) {
    console.warn('Supabase inquiry insert note:', err);
  }

  // 2. Also attempt express backend API (if running)
  try {
    await fetch('/api/client-inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRecord),
    }).catch(() =>
      fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRecord),
      })
    );
  } catch {
    // silent fallback
  }

  // 3. Always persist in LocalStorage so data is NEVER lost
  try {
    const existing = await getInquiries();
    const updated = [newRecord, ...existing.filter((item) => item.id !== newRecord.id)];
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }

  return { success: true, data: newRecord };
}

/**
 * Update the status or admin notes of an inquiry
 */
export async function updateInquiryStatus(
  id: number | string,
  status: 'new' | 'contacted' | 'resolved' | 'archived',
  notes?: string
): Promise<boolean> {
  const updatePayload = { status, ...(notes !== undefined ? { notes } : {}) };

  // Update Supabase 'client_inquiries'
  try {
    await supabase
      .from('client_inquiries')
      .update(updatePayload)
      .eq('id', id);
  } catch (err) {
    console.warn('Supabase status update error:', err);
  }

  // Update backend API
  try {
    await fetch(`/api/client-inquiries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, notes }),
    }).catch(() =>
      fetch(`/api/inquiries/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, notes }),
      })
    );
  } catch {
    // ignore
  }

  // Update LocalStorage
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const items: ContactInquiryRecord[] = JSON.parse(raw);
      const updated = items.map((item) =>
        String(item.id) === String(id)
          ? { ...item, status, ...(notes !== undefined ? { notes } : {}) }
          : item
      );
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch {
    // ignore
  }

  return true;
}

/**
 * Delete an inquiry
 */
export async function deleteInquiry(id: number | string): Promise<boolean> {
  // Delete from Supabase 'client_inquiries'
  try {
    await supabase.from('client_inquiries').delete().eq('id', id);
  } catch (err) {
    console.warn('Supabase delete inquiry error:', err);
  }

  // Delete from backend API
  try {
    await fetch(`/api/client-inquiries/${id}`, { method: 'DELETE' }).catch(() =>
      fetch(`/api/inquiries/${id}`, { method: 'DELETE' })
    );
  } catch {
    // ignore
  }

  // Delete from LocalStorage
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const items: ContactInquiryRecord[] = JSON.parse(raw);
      const filtered = items.filter((item) => String(item.id) !== String(id));
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filtered));
    }
  } catch {
    // ignore
  }

  return true;
}

/**
 * Sync all local inquiries into Supabase 'client_inquiries' table
 */
export async function syncInquiriesToSupabase(): Promise<{
  success: boolean;
  syncedCount: number;
  error?: string;
}> {
  try {
    const list = await getInquiries();
    if (list.length === 0) {
      return { success: true, syncedCount: 0 };
    }

    let synced = 0;
    for (const item of list) {
      const payload = {
        name: item.name,
        email: item.email,
        phone: item.phone,
        message: item.message,
        status: item.status,
        notes: item.notes || null,
        created_at: item.created_at,
      };

      const { error } = await supabase.from('client_inquiries').insert([payload]);
      if (!error) synced++;
    }

    return { success: true, syncedCount: synced };
  } catch (err: any) {
    return { success: false, syncedCount: 0, error: err?.message };
  }
}
