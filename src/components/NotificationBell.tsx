// Notification: notification popover with real-time announcement feed
// Notification bell and alerts center
import { useState, useEffect, useRef } from 'react';
import { Bell, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface Notification {
  id: string;
  title: string;
  body: string;
  sent_by: string;
  sent_by_email: string | null;
  created_at: string;
  is_active: boolean;
}

const NOTIF_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours — notifications are rare; drastically cuts Supabase logs & egress
const NOTIF_CACHE_KEY = 'cached_notifications_v2';
const NOTIF_TIME_KEY = 'cached_notifications_v2_time';

export default function NotificationBell() {
  const { user, isOwner } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>(() => {
    try {
      const cached = localStorage.getItem(NOTIF_CACHE_KEY);
      const time = localStorage.getItem(NOTIF_TIME_KEY);
      if (cached && time && Date.now() - Number(time) < NOTIF_CACHE_TTL_MS) {
        return JSON.parse(cached);
      }
    } catch {
      // Ignore cache parse error
    }
    return [];
  });
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const fetchNotifications = async (force = false) => {
    if (!force) {
      try {
        const cached = localStorage.getItem(NOTIF_CACHE_KEY);
        const time = localStorage.getItem(NOTIF_TIME_KEY);
        if (cached && time && Date.now() - Number(time) < NOTIF_CACHE_TTL_MS) {
          return;
        }
      } catch {
        // Ignore cache access error
      }
    }

    const { data } = await (supabase as any)
      .from('notifications')
      .select('id, title, body, sent_by, created_at, is_active')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(20);
    if (data) {
      setNotifications(data as Notification[]);
      try {
        localStorage.setItem(NOTIF_CACHE_KEY, JSON.stringify(data));
        localStorage.setItem(NOTIF_TIME_KEY, String(Date.now()));
      } catch {
        // Ignore cache storage error
      }
    }
  };

  // Fetch notifications on mount (only if 24h cache expired) & listen for owner updates
  useEffect(() => {
    fetchNotifications();
    const handleNotifUpdate = () => fetchNotifications(true);
    window.addEventListener('studyhub_notifications_updated', handleNotifUpdate);
    return () => window.removeEventListener('studyhub_notifications_updated', handleNotifUpdate);
  }, []);

  // Fetch read IDs for logged-in users (cached 24h per user in localStorage to minimize Supabase API logs)
  useEffect(() => {
    if (!user) return;
    const cacheKey = `cached_notif_reads_v2_${user.id}`;
    const timeKey = `${cacheKey}_time`;
    try {
      const cached = localStorage.getItem(cacheKey);
      const time = localStorage.getItem(timeKey);
      if (cached && time && Date.now() - Number(time) < NOTIF_CACHE_TTL_MS) {
        setReadIds(new Set(JSON.parse(cached)));
        return;
      }
    } catch {}
    const fetchReads = async () => {
      const { data } = await (supabase as any)
        .from('user_notification_reads')
        .select('notification_id')
        .eq('user_id', user.id);
      if (data) {
        const ids = (data as any[]).map(r => r.notification_id);
        setReadIds(new Set(ids));
        try {
          localStorage.setItem(cacheKey, JSON.stringify(ids));
          localStorage.setItem(timeKey, String(Date.now()));
        } catch {}
      }
    };
    fetchReads();
  }, [user]);

  const unreadCount = notifications.filter(n => !readIds.has(n.id)).length;

  const markAllRead = async () => {
    if (!user) return;
    const unread = notifications.filter(n => !readIds.has(n.id));
    if (unread.length === 0) return;
    const rows = unread.map(n => ({ user_id: user.id, notification_id: n.id }));
    await (supabase as any).from('user_notification_reads').upsert(rows, { onConflict: 'user_id,notification_id' });
    setReadIds(prev => {
      const next = new Set(prev);
      unread.forEach(n => next.add(n.id));
      try {
        localStorage.setItem(`cached_notif_reads_v2_${user.id}`, JSON.stringify(Array.from(next)));
        localStorage.setItem(`cached_notif_reads_v2_${user.id}_time`, String(Date.now()));
      } catch {}
      return next;
    });
  };

  const handleOpen = () => {
    const willOpen = !open;
    setOpen(willOpen);
    if (willOpen) markAllRead();
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await (supabase as any).from('notifications').delete().eq('id', id);
    setNotifications(prev => {
      const next = prev.filter(n => n.id !== id);
      try {
        localStorage.setItem(NOTIF_CACHE_KEY, JSON.stringify(next));
        localStorage.setItem(NOTIF_TIME_KEY, String(Date.now()));
      } catch {}
      return next;
    });
  };

  const timeAgo = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <div ref={ref} className="relative">
      {/* Bell trigger — plain icon, no filled background */}
      <button
        onClick={handleOpen}
        aria-label="Notifications"
        className="relative flex items-center justify-center w-9 h-9 rounded-full text-foreground/70 hover:text-foreground hover:bg-muted transition-all duration-200"
      >
        <Bell className="h-[19px] w-[19px]" strokeWidth={1.8} />
        {unreadCount > 0 && (
          <span
            className="absolute top-[4px] right-[4px] flex h-[16px] w-[16px] items-center justify-center rounded-full text-[9px] font-bold text-white leading-none"
            style={{ background: '#EF4444', boxShadow: '0 0 0 2px hsl(var(--background))' }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div
          className="fixed md:absolute right-4 md:right-0 top-16 md:top-full mt-2 z-[300] overflow-hidden"
          style={{
            width: 'min(380px, calc(100vw - 32px))',
            background: 'hsl(var(--card))',
            border: '1px solid hsl(var(--border))',
            borderRadius: 16,
            boxShadow: '0 8px 40px rgba(0,0,0,0.14), 0 2px 8px rgba(0,0,0,0.06)',
          }}
        >
          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '13px 16px', borderBottom: '1px solid hsl(var(--border))',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={15} style={{ color: 'hsl(var(--foreground))', opacity: 0.7 }} strokeWidth={1.8} />
              <span style={{ fontSize: 14, fontWeight: 700, color: 'hsl(var(--foreground))' }}>
                Notifications
              </span>
              {unreadCount > 0 && (
                <span style={{
                  padding: '1px 7px', borderRadius: 999, fontSize: 10.5, fontWeight: 700,
                  background: '#EF4444', color: '#fff',
                }}>
                  {unreadCount} new
                </span>
              )}
            </div>
          </div>

          {/* List */}
          <div style={{ maxHeight: 400, overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <div style={{ padding: '40px 16px', textAlign: 'center' }}>
                <Bell size={32} style={{ color: 'hsl(var(--muted-foreground))', opacity: 0.3, margin: '0 auto 10px' }} />
                <p style={{ fontSize: 13.5, color: 'hsl(var(--muted-foreground))' }}>No notifications yet</p>
              </div>
            ) : (
              notifications.map(n => {
                const isUnread = !readIds.has(n.id);
                return (
                  <div
                    key={n.id}
                    style={{
                      padding: '12px 16px',
                      borderBottom: '1px solid hsl(var(--border))',
                      background: isUnread ? 'hsl(var(--primary)/0.04)' : 'transparent',
                      transition: 'background 0.15s',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      {/* Sender initial avatar */}
                      <div style={{
                        width: 32, height: 32, borderRadius: '50%',
                        background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(262 83% 65%))',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0, fontSize: 12, fontWeight: 700, color: '#fff',
                        marginTop: 1,
                      }}>
                        {n.sent_by.charAt(0).toUpperCase()}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 2 }}>
                          <span style={{ fontSize: 13, fontWeight: 700, color: 'hsl(var(--foreground))', lineHeight: 1.3 }}>
                            {n.title}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                            {isUnread && (
                              <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'hsl(var(--primary))', display: 'inline-block' }} />
                            )}
                            {/* Owner delete button */}
                            {isOwner && (
                              <button
                                onClick={e => handleDelete(n.id, e)}
                                title="Delete notification"
                                style={{
                                  background: 'none', border: 'none', cursor: 'pointer',
                                  padding: '2px 4px', borderRadius: 5, color: '#EF4444',
                                  opacity: 0.7, transition: 'opacity 0.15s',
                                  display: 'flex', alignItems: 'center',
                                }}
                                onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
                                onMouseLeave={e => (e.currentTarget.style.opacity = '0.7')}
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                        <p style={{ fontSize: 12, color: 'hsl(var(--muted-foreground))', margin: '0 0 4px', lineHeight: 1.5 }}>
                          {n.body}
                        </p>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                          <span style={{ fontWeight: 600, color: 'hsl(var(--primary))' }}>{n.sent_by}</span>
                          <span style={{ color: 'hsl(var(--muted-foreground))' }}>·</span>
                          <span style={{ color: 'hsl(var(--muted-foreground))' }}>{timeAgo(n.created_at)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          {!user && notifications.length > 0 && (
            <div style={{
              padding: '10px 16px', borderTop: '1px solid hsl(var(--border))',
              background: 'hsl(var(--muted)/0.3)', textAlign: 'center',
            }}>
              <p style={{ fontSize: 11.5, color: 'hsl(var(--muted-foreground))', margin: 0 }}>
                Sign in to track read notifications
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
// Reviewed: academic catalog & interface consistency check (v2.0.41)
// Reviewed: academic catalog & interface consistency check (v2.1.316)
