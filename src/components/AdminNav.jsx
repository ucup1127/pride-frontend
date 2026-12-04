import { Link, useLocation } from 'react-router-dom';
import Layout from './Layout';

const ADMIN_TABS = [
  { to: '/admin', label: 'Ringkasan' },
  { to: '/admin/payments', label: 'Pesanan & Verifikasi', badgeKey: 'pendingReviews' },
  { to: '/admin/users', label: 'Pengguna & Undangan' },
  { to: '/admin/settings', label: 'Rekening & QRIS' },
];

export function formatWhatsappHref(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `https://wa.me/62${digits.slice(1)}`;
  if (digits.startsWith('62')) return `https://wa.me/${digits}`;
  return `https://wa.me/62${digits}`;
}

export function AdminAccessDenied() {
  return (
    <Layout>
      <section className="container admin-dashboard">
        <div className="eyebrow">RUANG PEMILIK PRIDE</div>
        <h1 className="display">Akses pemilik diperlukan.</h1>
        <p>Masuk dengan akun yang memiliki role admin untuk mengelola operasional Pride.</p>
      </section>
    </Layout>
  );
}

export default function AdminNav({ pendingReviews = 0 }) {
  const { pathname } = useLocation();
  return (
    <nav className="admin-nav" aria-label="Navigasi panel admin">
      {ADMIN_TABS.map((tab) => {
        const active = pathname === tab.to;
        const count = tab.badgeKey === 'pendingReviews' ? pendingReviews : 0;
        return (
          <Link
            key={tab.to}
            to={tab.to}
            className={`admin-nav__link${active ? ' is-active' : ''}`}
          >
            <span>{tab.label}</span>
            {count > 0 && <span className="admin-nav__badge">{count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
