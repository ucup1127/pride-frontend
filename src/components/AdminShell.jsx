import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { ConfirmDialog, useToast } from './Feedback';

const SIDEBAR_STORAGE_KEY = 'pride_admin_sidebar_collapsed';

function IconOverview() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="9" rx="2" />
      <rect x="14" y="3" width="7" height="5" rx="2" />
      <rect x="14" y="12" width="7" height="9" rx="2" />
      <rect x="3" y="16" width="7" height="5" rx="2" />
    </svg>
  );
}

function IconVerify() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="3" />
      <line x1="2" y1="10" x2="22" y2="10" />
      <path d="M7 15h3" />
    </svg>
  );
}

function IconUsers() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function IconSettings() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function IconExternal() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

function IconLogout() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function IconChevron({ collapsed }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {collapsed ? <polyline points="9 18 15 12 9 6" /> : <polyline points="15 18 9 12 15 6" />}
    </svg>
  );
}

const NAV_ITEMS = [
  { to: '/admin', label: 'Ringkasan', Icon: IconOverview },
  { to: '/admin/payments', label: 'Verifikasi', Icon: IconVerify, badgeKey: 'pendingReviews' },
  { to: '/admin/users', label: 'Pengguna & Undangan', Icon: IconUsers },
  { to: '/admin/settings', label: 'Rekening, QRIS & 2FA', Icon: IconSettings },
];

export default function AdminShell({
  children,
  pendingReviews = 0,
  onRefresh,
  refreshing = false,
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { adminSession, signOutAdmin } = useAuth();
  const toast = useToast();

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Abaikan jika storage diblokir
      }
      return next;
    });
  };

  const user = adminSession?.user || {};
  const displayName = user.name || user.email?.split('@')[0] || 'Pemilik';
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOutAdmin({ revokeServer: true });
      toast.info('Sesi admin telah diakhiri dengan aman.');
      navigate('/admin/login', { replace: true });
    } finally {
      setLoggingOut(false);
      setConfirmLogout(false);
    }
  };

  return (
    <div className={`adm-shell${collapsed ? ' is-collapsed' : ''}`}>
      {mobileOpen && (
        <div
          className="adm-sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`adm-sidebar${mobileOpen ? ' is-mobile-open' : ''}`} aria-label="Menu Admin">
        <div className="adm-sidebar__top">
          <Link to="/admin" className="adm-brand" onClick={() => setMobileOpen(false)}>
            <span className="adm-brand-dot" aria-hidden="true">P</span>
            {!collapsed && (
              <div className="adm-brand-copy">
                <strong>Pride</strong>
                <span>Owner Console</span>
              </div>
            )}
          </Link>

          <button
            type="button"
            className="adm-collapse-btn"
            onClick={toggleCollapsed}
            title={collapsed ? 'Tampilkan sidebar' : 'Sembunyikan sidebar'}
            aria-label={collapsed ? 'Tampilkan sidebar' : 'Sembunyikan sidebar'}
            aria-expanded={!collapsed}
          >
            <IconChevron collapsed={collapsed} />
          </button>
        </div>

        <nav className="adm-sidebar__nav">
          {!collapsed && <div className="adm-sidebar__label">MENU UTAMA</div>}
          {NAV_ITEMS.map(({ to, label, Icon, badgeKey }) => {
            const active = pathname === to;
            const badge = badgeKey === 'pendingReviews' ? pendingReviews : 0;
            return (
              <Link
                key={to}
                to={to}
                className={`adm-nav-item${active ? ' is-active' : ''}`}
                title={collapsed ? label : undefined}
                aria-label={label}
                onClick={() => setMobileOpen(false)}
              >
                <span className="adm-nav-item__icon">
                  <Icon />
                  {collapsed && badge > 0 && <i className="adm-dot-alert" />}
                </span>
                {!collapsed && <span className="adm-nav-item__text">{label}</span>}
                {!collapsed && badge > 0 && <span className="adm-pill-badge">{badge}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="adm-sidebar__footer">
          {onRefresh && (
            <button
              type="button"
              className="adm-nav-item adm-nav-item--btn"
              onClick={onRefresh}
              disabled={refreshing}
              title={collapsed ? 'Muat ulang data' : undefined}
            >
              <span className="adm-nav-item__icon">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="23 4 23 10 17 10" />
                  <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                </svg>
              </span>
              {!collapsed && <span className="adm-nav-item__text">{refreshing ? 'Memuat…' : 'Muat ulang data'}</span>}
            </button>
          )}

          <Link
            to="/"
            className="adm-nav-item"
            title={collapsed ? 'Buka situs publik' : undefined}
          >
            <span className="adm-nav-item__icon"><IconExternal /></span>
            {!collapsed && <span className="adm-nav-item__text">Lihat situs publik</span>}
          </Link>

          <div className="adm-sidebar__profile">
            <span className="adm-avatar" aria-hidden="true">{initials}</span>
            {!collapsed && (
              <div className="adm-profile-meta">
                <strong>{displayName}</strong>
                <small>{user.email || 'admin'}</small>
              </div>
            )}
            <button
              type="button"
              className="adm-icon-logout"
              onClick={() => setConfirmLogout(true)}
              title="Keluar & cabut semua sesi admin"
              aria-label="Keluar dari console admin"
            >
              <IconLogout />
            </button>
          </div>
        </div>
      </aside>

      <div className="adm-content-wrap">
        <div className="adm-mobile-bar">
          <button
            type="button"
            className="adm-mobile-menu-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu admin"
          >
            ☰ Menu Admin
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {pendingReviews > 0 && (
              <Link to="/admin/payments" className="adm-pill-badge">
                {pendingReviews} perlu verifikasi
              </Link>
            )}
            <button
              type="button"
              className="adm-mobile-menu-btn"
              onClick={() => setConfirmLogout(true)}
              aria-label="Keluar dari console admin"
            >
              Keluar
            </button>
          </div>
        </div>

        <main className="adm-main">{children}</main>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        eyebrow="KEAMANAN ADMIN"
        title="Keluar dari Admin Console?"
        description="Sesi administrator akan diakhiri dan semua token akses aktif akan dicabut dari server."
        confirmLabel="Ya, keluar"
        cancelLabel="Batal"
        danger
        busy={loggingOut}
        onCancel={() => setConfirmLogout(false)}
        onConfirm={handleLogout}
      />
    </div>
  );
}
