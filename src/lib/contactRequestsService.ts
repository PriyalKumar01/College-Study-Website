// Support: contact-us callback & support request service persisted via Supabase notifications
import { supabase } from '@/integrations/supabase/client';

export interface ContactRequest {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  branch?: string;
  college?: string;
  reason: string;
  userId?: string;
  status: 'pending' | 'resolved';
  createdAt: string;
  resolvedAt?: string;
}

const LOCAL_CONTACT_KEY = 'csh_user_contact_requests';

function getLocalRequests(): ContactRequest[] {
  try {
    const raw = localStorage.getItem(LOCAL_CONTACT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalRequest(req: ContactRequest) {
  try {
    const existing = getLocalRequests();
    const updated = [req, ...existing.filter((r) => r.id !== req.id)];
    localStorage.setItem(LOCAL_CONTACT_KEY, JSON.stringify(updated));
  } catch {}
}

export async function submitContactRequest(payload: {
  name: string;
  email: string;
  whatsapp: string;
  branch?: string;
  college?: string;
  reason: string;
  userId?: string;
}): Promise<{ success: boolean; request?: ContactRequest; error?: string }> {
  const createdAt = new Date().toISOString();
  const dataPayload: Omit<ContactRequest, 'id'> = {
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    whatsapp: payload.whatsapp.trim(),
    branch: payload.branch?.trim() || undefined,
    college: payload.college?.trim() || undefined,
    reason: payload.reason.trim(),
    userId: payload.userId,
    status: 'pending',
    createdAt,
  };

  try {
    const { data, error } = await (supabase as any)
      .from('notifications')
      .insert({
        title: `[CONTACT_REQUEST:PENDING] ${dataPayload.name} | ${dataPayload.whatsapp}`,
        body: JSON.stringify(dataPayload),
        sent_by: dataPayload.name,
        sent_by_email: dataPayload.email,
        is_active: false,
      })
      .select('id, created_at')
      .single();

    if (error) throw error;

    const fullReq: ContactRequest = {
      ...dataPayload,
      id: data?.id || `contact-${Date.now()}`,
      createdAt: data?.created_at || createdAt,
    };

    saveLocalRequest(fullReq);
    return { success: true, request: fullReq };
  } catch (err: any) {
    console.warn('Could not insert contact request to Supabase, using local fallback:', err);
    const localReq: ContactRequest = {
      ...dataPayload,
      id: `contact-${Date.now()}`,
    };
    saveLocalRequest(localReq);
    return { success: true, request: localReq };
  }
}

export async function fetchAllContactRequests(): Promise<ContactRequest[]> {
  try {
    const { data, error } = await (supabase as any)
      .from('notifications')
      .select('id, title, body, sent_by, sent_by_email, created_at')
      .eq('is_active', false)
      .like('title', '[CONTACT_REQUEST%')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const remote: ContactRequest[] = [];
    if (Array.isArray(data)) {
      for (const row of data) {
        try {
          const parsed = JSON.parse(row.body);
          const isResolved = row.title.includes(':RESOLVED') || parsed.status === 'resolved';
          remote.push({
            id: row.id,
            name: parsed.name || row.sent_by || 'Student',
            email: row.sent_by_email || parsed.email || '',
            whatsapp: parsed.whatsapp || '',
            branch: parsed.branch,
            college: parsed.college,
            reason: parsed.reason || '',
            userId: parsed.userId,
            status: isResolved ? 'resolved' : 'pending',
            createdAt: parsed.createdAt || row.created_at,
            resolvedAt: parsed.resolvedAt,
          });
        } catch {}
      }
    }

    const remoteIds = new Set(remote.map((r) => r.id));
    const localOnly = getLocalRequests().filter((r) => !remoteIds.has(r.id) && r.id.startsWith('contact-'));
    return [...remote, ...localOnly];
  } catch (err) {
    console.warn('Error fetching contact requests:', err);
    return getLocalRequests();
  }
}

export async function markContactRequestResolved(
  requestId: string,
  req: ContactRequest
): Promise<{ success: boolean }> {
  const resolvedAt = new Date().toISOString();
  const updatedBody = JSON.stringify({
    ...req,
    status: 'resolved',
    resolvedAt,
  });

  try {
    if (!requestId.startsWith('contact-')) {
      const { error } = await (supabase as any)
        .from('notifications')
        .update({
          title: `[CONTACT_REQUEST:RESOLVED] ${req.name} | ${req.whatsapp}`,
          body: updatedBody,
        })
        .eq('id', requestId);

      if (error) throw error;
    }

    saveLocalRequest({ ...req, id: requestId, status: 'resolved', resolvedAt });
    return { success: true };
  } catch (err) {
    console.warn('Failed updating contact request status:', err);
    saveLocalRequest({ ...req, id: requestId, status: 'resolved', resolvedAt });
    return { success: false };
  }
}

export async function deleteContactRequest(requestId: string): Promise<{ success: boolean }> {
  try {
    if (!requestId.startsWith('contact-')) {
      const { error } = await (supabase as any)
        .from('notifications')
        .delete()
        .eq('id', requestId);
      if (error) throw error;
    }
    const existing = getLocalRequests().filter((r) => r.id !== requestId);
    localStorage.setItem(LOCAL_CONTACT_KEY, JSON.stringify(existing));
    return { success: true };
  } catch (err) {
    console.warn('Failed deleting contact request:', err);
    return { success: false };
  }
}
