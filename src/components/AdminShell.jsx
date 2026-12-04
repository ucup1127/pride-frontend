import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

const NAV_ITEMS = [
  { to: '/admin', label: 'Ringkasan', short: '◈' },
  { to: '/admin/payments', label: 'Verifikasi', short: '⇄', badgeKey: 'pendingReviews' },
  { to: '/admin/users', label: 'Pengguna & Undangan', short: '◎' },
  { to: '/admin/settings', label: 'Rekening, QRIS & 2FA', short: '⚙' },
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

  const user = adminSession?.user || {};
  const displayName = user.name || user.email?.split('@')[0] || 'Pemilik';
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    await signOutAdmin({ revokeServer: true });
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="adm-app">
      {/* Top Pill Navigation Header */}
      <header className="adm-topbar">
        <Link to="/admin" className="adm-brand">
          <span className="adm-brand-dot" aria-hidden="true">P</span>
          <span className="adm-brand-name">Pride</span>
          <span className="adm-brand-tag">Owner</span>
        </Link>

        <nav className="adm-top-pills" aria-label="Navigasi Admin">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.to;
            const badge = item.badgeKey === 'pendingReviews' ? pendingReviews : 0;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`adm-top-pill${active ? ' is-active' : ''}`}
              >
                <span>{item.label}</span>
                {badge > 0 && <span className="adm-pill-badge">{badge}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="adm-top-right">
          {onRefresh && (
            <button
              type="button"
              className="adm-icon-btn"
              onClick={onRefresh}
              disabled={refreshing}
              title="Muat ulang data"
              aria-label="Muat ulang data"
            >
              ↻
            </button>
          )}
          <Link
            to="/admin/payments"
            className="adm-icon-btn"
            title="Antrean verifikasi"
            aria-label="Antrean verifikasi"
          >
            <span>🔔</span>
            {pendingReviews > 0 && <i className="adm-dot-alert" />}
          </Link>

          <div className="adm-profile-pill">
            <span className="adm-avatar" aria-hidden="true">{initials}</span>
            <div className="adm-profile-meta">
              <strong>{displayName}</strong>
              <small>{user.email || 'admin'}</small>
            </div>
            <button
              type="button"
              className="adm-logout-chip"
              onClick={handleLogout}
              title="Keluar & cabut semua sesi admin"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <div className="adm-workspace">
        {/* Left Floating Icon Rail */}
        <aside className="adm-rail" aria-label="Pintasan Admin">
          <div className="adm-rail-group">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`adm-rail-btn${active ? ' is-active' : ''}`}
                  title={item.label}
                  aria-label={item.label}
                >
                  {item.short}
                </Link>
              );
            })}
          </div>
          <div className="adm-rail-group adm-rail-group--bottom">
            <Link to="/" className="adm-rail-btn" title="Lihat situs publik" aria-label="Lihat situs publik">
              ↗
            </Link>
            <button
              type="button"
              className="adm-rail-btn"
              onClick={handleLogout}
              title="Keluar dari sesi admin"
              aria-label="Keluar dari sesi admin"
            >
              ⎋
            </button>
          </div>
        </aside>

        <main className="adm-main">{children}</main>
      </div>
    </div>
  );
}
