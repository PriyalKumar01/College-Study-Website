import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { getCachedData, setCachedData, removeCachedData, DEFAULT_CACHE_TTL_MS } from '@/lib/cacheUtils';

import { isDisposableDomain, validateEmail, isDirectlyAllowedDomain } from '@/utils/emailValidation';
import { syncUserMetadataIfIncomplete, isValidAcademicField, isNumericOrRollNumber } from '@/utils/userMetadataHelper';

type UserRole = 'member' | 'admin' | 'owner';
type ApprovalStatus = 'approved' | 'pending' | 'rejected';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  userRole: UserRole;
  isAdmin: boolean;
  isOwner: boolean;
  isBanned: boolean;
  approvalStatus: ApprovalStatus;
  isProfileComplete: boolean;
  avatarUrl: string;
  signOut: () => Promise<void>;
  refreshRole: () => Promise<void>;
  refreshApprovalStatus: () => Promise<void>;
  refreshProfileStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<UserRole>('member');
  const [isBanned, setIsBanned] = useState<boolean>(() => {
    return Boolean(localStorage.getItem('csh_banned_user'));
  });
  const [approvalStatus, setApprovalStatus] = useState<ApprovalStatus>(() => {
    try {
      const cached = localStorage.getItem('csh_approval_status');
      if (cached === 'approved' || cached === 'pending' || cached === 'rejected') {
        return cached as ApprovalStatus;
      }
    } catch {}
    return 'pending';
  });

  const [isProfileComplete, setIsProfileComplete] = useState<boolean>(() => {
    try {
      return (
        localStorage.getItem('csh_profile_complete') === 'true' &&
        Boolean(localStorage.getItem('csh_profile_complete_uid'))
      );
    } catch {
      return false;
    }
  });
  const [avatarUrl, setAvatarUrl] = useState<string>('');

  const syncAvatarUrl = async (userObj: User | null) => {
    if (!userObj) {
      setAvatarUrl('');
      return;
    }

    const metaAvatar = (userObj.user_metadata?.avatar_url || userObj.user_metadata?.picture || '').trim();
    let localAvatar = '';
    try {
      localAvatar = (
        sessionStorage.getItem(`cached_avatar_${userObj.id}`) ||
        localStorage.getItem(`csh_avatar_${userObj.id}`) ||
        ''
      ).trim();
    } catch {}

    if (localAvatar || metaAvatar) {
      setAvatarUrl(localAvatar || metaAvatar);
    }

    try {
      let query = supabase.from('profiles').select('avatar_url');
      const cleanEmail = userObj.email?.toLowerCase().trim();
      if (cleanEmail) {
        query = query.or(`user_id.eq.${userObj.id},email.ilike.${cleanEmail}`);
      } else {
        query = query.eq('user_id', userObj.id);
      }
      const { data } = await query.order('updated_at', { ascending: false }).limit(1).maybeSingle();
      const dbAvatar = (data?.avatar_url || '').trim();
      const resolved = dbAvatar || localAvatar || metaAvatar || '';
      setAvatarUrl(resolved);
      if (resolved) {
        try {
          sessionStorage.setItem(`cached_avatar_${userObj.id}`, resolved);
          localStorage.setItem(`csh_avatar_${userObj.id}`, resolved);
        } catch {}
      }
    } catch {}
  };

  const checkAndRejectDisposable = async (email?: string, userObj?: User | null): Promise<boolean> => {
    if (!email) return false;

    // For active sessions, only flag known disposable domains synchronously without aggressive external network API timeouts
    const domain = email.split('@')[1];
    if (domain && isDisposableDomain(domain)) {
      console.warn('Disposable email domain flagged:', email);
      return false;
    }
    return false;
  };

  const fetchUserRole = async (email: string | undefined, force = false): Promise<UserRole> => {
    if (!email) {
      setUserRole('member');
      return 'member';
    }

    const cleanEmail = email.toLowerCase().trim();
    if (!force) {
      const cachedRole = getCachedData<UserRole>(`role_${cleanEmail}`, DEFAULT_CACHE_TTL_MS);
      if (cachedRole) {
        setUserRole(cachedRole);
        return cachedRole;
      }
    }

    try {
      const { data, error } = await supabase
        .from('admin_roles')
        .select('role')
        .ilike('user_email', cleanEmail)
        .neq('role', 'removed')
        .maybeSingle();

      if (error) {
        console.error('Error fetching role:', error);
        // SECURITY: Fail closed to lowest privilege on DB error (never grant client 'owner' on network failure)
        setUserRole('member');
        return 'member';
      }

      let role: UserRole = 'member';
      const isSuper = data?.role === 'owner' || data?.role === 'super_admin' || cleanEmail === 'priyalkumar06@gmail.com';
      if (isSuper) {
        role = 'owner';
      } else if (data?.role === 'admin') {
        role = 'admin';
      }
      setUserRole(role);
      setCachedData(`role_${cleanEmail}`, role);
      return role;
    } catch {
      setUserRole('member');
      return 'member';
    }
  };

  const refreshRole = async () => {
    await fetchUserRole(user?.email ?? undefined, true);
  };

  const checkBanAndApproval = async (userObj: User | null, force = false, resolvedRole?: UserRole): Promise<boolean> => {
    if (!userObj) {
      setIsBanned(false);
      setApprovalStatus('approved');
      return false;
    }

    const email = userObj.email?.toLowerCase().trim() || '';
    const domain = email.split('@')[1] || '';
    const activeRole = resolvedRole || userRole;
    const isOwnerOrAdmin = email === 'priyalkumar06@gmail.com' || activeRole === 'owner' || activeRole === 'admin';
    const isWhitelisted = isDirectlyAllowedDomain(domain);

    // Only owner accounts skip approval/ban DB checks; whitelisted domains (like @hbtu.ac.in)
    // MUST still be checked for banned_until so banned students cannot bypass bans!
    if (email === 'priyalkumar06@gmail.com' || activeRole === 'owner') {
      setIsBanned(false);
      setApprovalStatus('approved');
      try { localStorage.setItem('csh_approval_status', 'approved'); } catch {}
      return false;
    }

    // Cache check: avoid hammering Supabase on every tab switch / interval
    const cacheKey = `sec_check_${userObj.id}`;
    if (!force) {
      const cached = getCachedData<{ banned: boolean; status: ApprovalStatus }>(cacheKey, 15 * 60 * 1000);
      if (cached) {
        setIsBanned(cached.banned);
        setApprovalStatus(cached.status);
        return cached.banned;
      }
    }

    try {
      // 1. Query public.profiles for banned_until and approval_status
      let query = supabase
        .from('profiles')
        .select('banned_until, approval_status');

      if (email) {
        query = query.or(`id.eq.${userObj.id},user_id.eq.${userObj.id},email.ilike.${email}`);
      } else {
        query = query.or(`id.eq.${userObj.id},user_id.eq.${userObj.id}`);
      }

      const { data: profile } = await query.order('updated_at', { ascending: false }).limit(1).maybeSingle();

      const bannedUntil = profile?.banned_until || (userObj as any)?.banned_until;
      if (bannedUntil) {
        const bannedTime = new Date(bannedUntil).getTime();
        if (bannedTime > Date.now()) {
          console.warn('User is currently banned until:', bannedUntil);
          setIsBanned(true);
          localStorage.setItem('csh_banned_user', userObj.email || 'banned');
          setCachedData(cacheKey, { banned: true, status: 'pending' });
          setTimeout(() => supabase.auth.signOut(), 0);
          setUser(null);
          setSession(null);
          setLoading(false);
          return true;
        }
      }

      // Not banned
      setIsBanned(false);
      localStorage.removeItem('csh_banned_user');

      // 2. Approval status check (whitelisted domains default to 'approved' unless explicitly rejected)
      const determinedStatus: ApprovalStatus = profile?.approval_status
        ? (profile.approval_status as ApprovalStatus)
        : (isWhitelisted || activeRole === 'admin' ? 'approved' : 'pending');

      setApprovalStatus(determinedStatus);
      try {
        localStorage.setItem('csh_approval_status', determinedStatus);
      } catch {}

      setCachedData(cacheKey, { banned: false, status: determinedStatus });
    } catch (err) {
      console.warn('Error checking ban and approval status:', err);
    }
    return false;
  };

  const refreshApprovalStatus = async () => {
    if (!user) return;
    await checkBanAndApproval(user, true);
  };

  const checkProfileCompletion = async (userObj: User | null): Promise<boolean> => {
    if (!userObj) {
      setIsProfileComplete(false);
      try {
        localStorage.removeItem('csh_profile_complete');
        localStorage.removeItem('csh_profile_complete_uid');
      } catch {}
      return false;
    }

    // If localStorage belongs to a different user, clear stale completion flags immediately
    try {
      const cachedUid = localStorage.getItem('csh_profile_complete_uid');
      if (cachedUid && cachedUid !== userObj.id) {
        localStorage.removeItem('csh_profile_complete');
        localStorage.removeItem('csh_profile_complete_uid');
      }
    } catch {}

    const meta = userObj.user_metadata || {};
    const metaFirstName = (meta.first_name || meta.name || '').trim();
    const hasCompleteMeta = Boolean(
      meta.profile_completed !== false &&
      (meta.profile_completed === true || meta.college) &&
      metaFirstName &&
      metaFirstName.toLowerCase() !== 'user' &&
      !isNumericOrRollNumber(metaFirstName) &&
      isValidAcademicField(meta.college) &&
      isValidAcademicField(meta.branch) &&
      isValidAcademicField(meta.year)
    );

    if (hasCompleteMeta) {
      setIsProfileComplete(true);
      try {
        localStorage.setItem('csh_profile_complete', 'true');
        localStorage.setItem('csh_profile_complete_uid', userObj.id);
        localStorage.setItem(`profile_completed_${userObj.id}`, 'true');
      } catch {}
      return true;
    }

    // Check DB profile table when metadata is incomplete or marked incomplete
    try {
      let query = supabase
        .from('profiles')
        .select('first_name, last_name, college, branch, year, user_id, email');

      if (userObj.email) {
        query = query.or(`user_id.eq.${userObj.id},email.eq.${userObj.email.toLowerCase().trim()}`);
      } else {
        query = query.eq('user_id', userObj.id);
      }

      const { data } = await query
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const dbFirst = (data?.first_name || '').trim();
      if (
        data &&
        dbFirst &&
        dbFirst.toLowerCase() !== 'user' &&
        !isNumericOrRollNumber(dbFirst) &&
        isValidAcademicField(data.college) &&
        isValidAcademicField(data.branch) &&
        isValidAcademicField(data.year)
      ) {
        // Auto-link migrated profile to new session user_id
        if (data.user_id !== userObj.id && userObj.email) {
          try {
            await supabase
              .from('profiles')
              .update({ user_id: userObj.id })
              .eq('email', userObj.email.toLowerCase().trim());
          } catch {}
        }
        setIsProfileComplete(true);
        try {
          localStorage.setItem('csh_profile_complete', 'true');
          localStorage.setItem('csh_profile_complete_uid', userObj.id);
          localStorage.setItem(`profile_completed_${userObj.id}`, 'true');
        } catch {}
        // Sync metadata quietly so user_metadata also reflects completion
        syncUserMetadataIfIncomplete(userObj, data);
        return true;
      }
    } catch (err) {
      console.warn('Error checking profile completion in AuthContext:', err);
    }

    setIsProfileComplete(false);
    try {
      localStorage.removeItem('csh_profile_complete');
      localStorage.removeItem('csh_profile_complete_uid');
      localStorage.removeItem(`profile_completed_${userObj.id}`);
    } catch {}
    return false;
  };

  const refreshProfileStatus = async () => {
    if (!user) return;
    await checkProfileCompletion(user);
  };

  useEffect(() => {
    const withTimeout = <T,>(promise: Promise<T>, ms: number, fallback: T): Promise<T> =>
      Promise.race([
        promise,
        new Promise<T>((resolve) => window.setTimeout(() => resolve(fallback), ms)),
      ]);

    // 1. Set up auth state listener - strictly synchronous/non-blocking
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        setUser(newSession?.user ?? null);

        if (newSession?.user?.email) {
          const activeUser = newSession.user;
          const email = activeUser.email.toLowerCase().trim();
          const domain = email.split('@')[1] || '';
          const isAllowed = email === 'priyalkumar06@gmail.com' || isDirectlyAllowedDomain(domain);
          if (isAllowed) {
            setApprovalStatus('approved');
            try { localStorage.setItem('csh_approval_status', 'approved'); } catch {}
          }

          syncAvatarUrl(activeUser);

          // Defer verification to next tick outside GoTrue auth dispatch lock
          setTimeout(async () => {
            try {
              await withTimeout(checkProfileCompletion(activeUser), 6000, false);
              const resolvedRole = await withTimeout(fetchUserRole(activeUser.email), 6000, 'member' as UserRole);
              const isBlocked = await withTimeout(checkAndRejectDisposable(activeUser.email, activeUser), 4000, false);
              if (isBlocked) {
                return;
              }

              const isUserBanned = await withTimeout(checkBanAndApproval(activeUser, false, resolvedRole), 6000, false);
              if (isUserBanned) return;

              if (_event === 'SIGNED_IN' || _event === 'INITIAL_SESSION') {
                syncUserMetadataIfIncomplete(activeUser);
              }
            } finally {
              setLoading(false);
            }
          }, 0);
        } else if (_event === 'SIGNED_OUT') {
          setUserRole('member');
          setApprovalStatus('approved');
          setIsProfileComplete(false);
          setAvatarUrl('');
          setLoading(false);
          try {
            localStorage.removeItem('csh_approval_status');
            localStorage.removeItem('csh_profile_complete');
            localStorage.removeItem('csh_profile_complete_uid');
          } catch {}
        } else {
          setLoading(false);
        }
      }
    );

    // 2. Initial session retrieval
    const getInitialSession = async () => {
      try {
        if (localStorage.getItem('csh_banned_user')) {
          setIsBanned(true);
        }

        const { data: { session: initSession } } = await withTimeout(
          supabase.auth.getSession(),
          8000,
          { data: { session: null } } as any
        );
        setSession(initSession);
        setUser(initSession?.user ?? null);

        if (initSession?.user?.email) {
          const activeUser = initSession.user;
          const email = activeUser.email.toLowerCase().trim();
          const domain = email.split('@')[1] || '';
          const isAllowed = email === 'priyalkumar06@gmail.com' || isDirectlyAllowedDomain(domain);
          if (isAllowed) {
            setApprovalStatus('approved');
            try { localStorage.setItem('csh_approval_status', 'approved'); } catch {}
          }

          await withTimeout(checkProfileCompletion(activeUser), 6000, false);
          syncAvatarUrl(activeUser);

          const resolvedRole = await withTimeout(fetchUserRole(activeUser.email), 6000, 'member' as UserRole);
          const isBlocked = await withTimeout(checkAndRejectDisposable(activeUser.email, activeUser), 4000, false);
          if (!isBlocked) {
            await withTimeout(checkBanAndApproval(activeUser, false, resolvedRole), 6000, false);
          }
        } else {
          setApprovalStatus('approved');
          setIsProfileComplete(false);
          try {
            localStorage.removeItem('csh_approval_status');
            localStorage.removeItem('csh_profile_complete');
            localStorage.removeItem('csh_profile_complete_uid');
          } catch {}
        }
      } catch (err) {
        console.warn('Error retrieving initial session:', err);
      } finally {
        setLoading(false);
      }
    };

    getInitialSession();

    return () => subscription.unsubscribe();
  }, []);

  // Listen for custom profile update events across the entire app
  useEffect(() => {
    const handleProfileUpdated = async () => {
      try {
        const { data: { user: freshUser } } = await supabase.auth.getUser();
        if (freshUser) {
          setUser(freshUser);
          await checkProfileCompletion(freshUser);
          await syncAvatarUrl(freshUser);
        } else if (user) {
          await checkProfileCompletion(user);
          await syncAvatarUrl(user);
        }
      } catch (err) {
        if (user) {
          await checkProfileCompletion(user);
        }
      }
    };
    window.addEventListener('studyhub_profile_updated', handleProfileUpdated);
    return () => {
      window.removeEventListener('studyhub_profile_updated', handleProfileUpdated);
    };
  }, [user]);

  // Zero-Egress lightweight security listener (Eliminates WebSocket connection & WAL replication egress)
  useEffect(() => {
    if (!user?.id) return;

    // Check ban and approval on mount with long cache TTL (2 hours) to prevent egress & log spikes
    checkBanAndApproval(user);

    // Refresh profile completion quietly only once per session mount if not yet verified for this user
    try {
      if (
        localStorage.getItem('csh_profile_complete') !== 'true' ||
        localStorage.getItem('csh_profile_complete_uid') !== user.id
      ) {
        checkProfileCompletion(user);
      }
    } catch {}

    // Only verify on focus if user has been away for more than 4 hours
    let lastFocusCheck = Date.now();
    const handleFocus = () => {
      if (Date.now() - lastFocusCheck > 4 * 60 * 60 * 1000) {
        lastFocusCheck = Date.now();
        checkBanAndApproval(user);
      }
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, [user?.id]);

  const signOut = async () => {
    setLoading(true);
    if (user?.email) {
      removeCachedData(`role_${user.email}`);
    }
    localStorage.removeItem('csh_banned_user');
    localStorage.removeItem('csh_approval_status');
    localStorage.removeItem('csh_profile_complete');
    localStorage.removeItem('csh_profile_complete_uid');
    if (user?.id) {
      localStorage.removeItem(`profile_completed_${user.id}`);
      localStorage.removeItem(`csh_avatar_${user.id}`);
      try { sessionStorage.removeItem(`cached_avatar_${user.id}`); } catch {}
    }
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setUserRole('member');
    setIsBanned(false);
    setApprovalStatus('approved');
    setIsProfileComplete(false);
    setAvatarUrl('');
    setLoading(false);
  };

  const isOwner = userRole === 'owner' || user?.email?.toLowerCase() === 'priyalkumar06@gmail.com';
  const isAdmin = isOwner || userRole === 'admin';

  const value = {
    user,
    session,
    loading,
    userRole,
    isAdmin,
    isOwner,
    isBanned,
    approvalStatus,
    isProfileComplete,
    avatarUrl,
    signOut,
    refreshRole,
    refreshApprovalStatus,
    refreshProfileStatus,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
// Reviewed: academic catalog & interface consistency check (v2.0.113)
