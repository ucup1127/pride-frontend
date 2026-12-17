import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import Logo from './Logo';

const MENU = [
  { id: 'ringkasan', label: 'Ringkasan', number: '01', to: '/dashboard#ringkasan' },
  { id: 'undanganmu', label: 'Undangan saya', number: '02', to: '/dashboard#undanganmu' },
  { id: 'daftar-tamu', label: 'Daftar tamu', number: '03', to: '/dashboard/tamu' },
  { id: 'ucapan-rsvp', label: 'Ucapan & RSVP', number: '04', to: '/dashboard#ucapan-rsvp' },
  { id: 'keamanan-akun', label: 'Keamanan akun', number: '05', to: '/dashboard#keamanan-akun' },
];

export default function DashboardShell({ activeMenu, children, planName = 'Paket aktif' }) {
  const { requestSignOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="dash">
      <aside className={`dash__side${menuOpen ? ' is-open' : ''}`}>
        <div className="dash__brand">
          <div className="dash__brand-copy">
            <Logo small />
            <span>AREA PELANGGAN</span>
          </div>
          <button
            type="button"
            className="dash__menu-toggle"
            aria-label={menuOpen ? 'Tutup menu dashboard' : 'Buka menu dashboard'}
            aria-expanded={menuOpen}
            aria-controls="dashboard-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className={`dash__menu-icon${menuOpen ? ' is-open' : ''}`} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>{menuOpen ? 'Tutup' : 'Menu'}</span>
          </button>
        </div>

        <div id="dashboard-menu" className="dash__side-menu">
          <nav className="dash__nav" aria-label="Menu dashboard">
            {MENU.map((item) => (
              <Link
                key={item.id}
                to={item.to}
                className={activeMenu === item.id ? 'is-active' : undefined}
                aria-current={activeMenu === item.id ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
              >
                <span>{item.number}</span>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="dash__side-bottom">
            <div className="dash__plan">
              <span>PAKET AKTIF</span>
              <strong>{planName}</strong>
              <Link to="/paket" onClick={() => setMenuOpen(false)}>
                Lihat paket <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <button
              type="button"
              className="dash__logout"
              onClick={() => {
                setMenuOpen(false);
                requestSignOut();
              }}
            >
              Keluar
            </button>
          </div>
        </div>
      </aside>

      <main className="dash__main">{children}</main>
    </div>
  );
}
