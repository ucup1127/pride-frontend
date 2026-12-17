import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ConfirmDialog, useToast } from './components/Feedback';
import {
  adminLogout,
  getAdminSession,
  getAdminToken,
  setAdminToken,
  setToken,
} from './services/api';

const KEY = 'pride_session';
const ADMIN_SESSION_KEY = 'pride_admin_session';
const ADMIN_IDLE_MS = 30 * 60 * 1000;
const AuthContext = createContext(null);

function readSession() {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeSession(session) {
  try {
    if (session) window.localStorage.setItem(KEY, JSON.stringify(session));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Penyimpanan browser bisa diblokir; sesi tetap hidup selama tab terbuka.
  }
}

function readAdminSession() {
  try {
    if (!getAdminToken()) return null;
    const raw = window.sessionStorage.getItem(ADMIN_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeAdminSession(adminSession) {
  try {
    if (adminSession) window.sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(adminSession));
    else window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // Abaikan jika sessionStorage diblokir
  }
}

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [session, setSession] = useState(readSession);
  const [adminSession, setAdminSession] = useState(readAdminSession);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const signOut = useCallback(() => {
    setToken(null);
    writeSession(null);
    setSession(null);
  }, []);

  const requestSignOut = useCallback(() => {
    setLogoutModalOpen(true);
  }, []);

  const confirmSignOut = useCallback(() => {
    setLogoutModalOpen(false);
    signOut();
    toast.info('Kamu telah keluar dari akun Pride.');
    navigate('/', { replace: true });
  }, [navigate, signOut, toast]);

  const signInAdmin = useCallback((next) => {
    if (next?.token) setAdminToken(next.token);
    const stamped = next ? { ...next, verifiedAt: Date.now() } : next;
    writeAdminSession(stamped);
    setAdminSession(stamped);
  }, []);

  const signOutAdmin = useCallback(async ({ revokeServer = true } = {}) => {
    if (revokeServer && getAdminToken()) {
      try {
        await adminLogout();
      } catch {
        // Tetap bersihkan sesi lokal walau server gagal dijangkau
      }
    }
    setAdminToken(null);
    writeAdminSession(null);
    setAdminSession(null);
  }, []);

  const updateAdminUser = useCallback((patch) => {
    setAdminSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, user: { ...prev.user, ...patch } };
      writeAdminSession(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const onAdminExpired = () => {
      setAdminToken(null);
      writeAdminSession(null);
      setAdminSession(null);
    };
    window.addEventListener('pride-admin-expired', onAdminExpired);
    return () => window.removeEventListener('pride-admin-expired', onAdminExpired);
  }, []);

  const value = useMemo(
    () => ({
      session,
      signIn(next) {
        if (next?.token) setToken(next.token);
        writeSession(next);
        setSession(next);
      },
      signOut,
      requestSignOut,
      adminSession,
      signInAdmin,
      signOutAdmin,
      updateAdminUser,
    }),
    [session, signOut, requestSignOut, adminSession, signInAdmin, signOutAdmin, updateAdminUser],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={logoutModalOpen}
        eyebrow="KONFIRMASI KELUAR"
        title="Yakin ingin keluar?"
        description="Sesi akun Pride kamu akan diakhiri dan kamu akan kembali ke halaman utama."
        confirmLabel="Ya, keluar"
        cancelLabel="Batal"
        danger
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={confirmSignOut}
      />
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

export function RequireAuth({ children }) {
  const { session } = useAuth();
  const location = useLocation();
  if (!session) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/masuk" replace state={{ from }} />;
  }
  return children;
}

export function RequireAdmin({ children }) {
  const { adminSession, signOutAdmin, updateAdminUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const hasToken = Boolean(getAdminToken()) && adminSession?.user?.role === 'admin';
  const recentlyVerified = Boolean(
    hasToken && adminSession?.verifiedAt && Date.now() - adminSession.verifiedAt < 60_000,
  );
  const [verified, setVerified] = useState(recentlyVerified);

  const redirectToLogin = useCallback(
    (expired = false) => {
      setVerified(false);
      navigate(expired ? '/admin/login?expired=1' : '/admin/login', { replace: true });
    },
    [navigate],
  );

  useEffect(() => {
    if (!hasToken) {
      setVerified(false);
      return undefined;
    }

    let active = true;
    getAdminSession()
      .then((user) => {
        if (!active) return;
        updateAdminUser(user);
        setVerified(true);
      })
      .catch(() => {
        if (!active) return;
        signOutAdmin({ revokeServer: false });
        redirectToLogin(true);
      });

    return () => { active = false; };
  }, [hasToken, location.pathname, location.search, redirectToLogin, signOutAdmin, updateAdminUser]);

  // Cegah akses halaman admin via tombol Back browser / bfcache saat sudah logout atau sesi habis
  useEffect(() => {
    const enforceAuthOnReturn = () => {
      const tokenPresent = Boolean(getAdminToken());
      if (!tokenPresent) {
        redirectToLogin(false);
      }
    };
    const onExpired = () => {
      redirectToLogin(true);
    };

    window.addEventListener('pageshow', enforceAuthOnReturn);
    window.addEventListener('popstate', enforceAuthOnReturn);
    window.addEventListener('focus', enforceAuthOnReturn);
    window.addEventListener('pride-admin-expired', onExpired);

    return () => {
      window.removeEventListener('pageshow', enforceAuthOnReturn);
      window.removeEventListener('popstate', enforceAuthOnReturn);
      window.removeEventListener('focus', enforceAuthOnReturn);
      window.removeEventListener('pride-admin-expired', onExpired);
    };
  }, [redirectToLogin]);

  // Auto-logout saat admin tidak aktif selama 30 menit
  useEffect(() => {
    if (!verified) return undefined;
    let timerId;
    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        signOutAdmin({ revokeServer: true });
        navigate('/admin/login?expired=1', { replace: true });
      }, ADMIN_IDLE_MS);
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      window.clearTimeout(timerId);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [verified, navigate, signOutAdmin]);

  if (!hasToken) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!verified) {
    return (
      <div className="adm-loading-screen" role="status">
        <div className="adm-loading-card">Memverifikasi sesi keamanan admin…</div>
      </div>
    );
  }

  return children;
}
