import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminNav, { AdminAccessDenied, formatWhatsappHref } from '../components/AdminNav';
import Layout from '../components/Layout';
import { useAuth } from '../auth';
import { formatPackagePrice, getPackage } from '../data/packages';
import { approveAdminOrder, getAdminSummary, listAdminOrders } from '../services/api';

const METRICS = [
  { key: 'totalOrders', label: 'Total pesanan', format: (value) => value },
  { key: 'pendingReviews', label: 'Perlu verifikasi', format: (value) => value },
  { key: 'activePackages', label: 'Paket aktif', format: (value) => value },
  { key: 'users', label: 'Total pengguna', format: (value) => value },
  { key: 'publishedInvitations', label: 'Undangan terbit', format: (value, summary) => `${value} / ${summary?.totalInvitations ?? 0}` },
  { key: 'grossRevenue', label: 'Pembayaran disetujui', format: formatPackagePrice },
  { key: 'refundTotal', label: 'Refund tercatat', format: formatPackagePrice },
  { key: 'netRevenue', label: 'Penerimaan bersih', format: formatPackagePrice },
];

const STATUS_LABELS = {
  pending: 'Menunggu bayar',
  review: 'Perlu verifikasi',
  underpaid: 'Nominal kurang',
  overpaid: 'Nominal lebih',
  paid: 'Disetujui',
  refunded: 'Refund',
  expired: 'Kedaluwarsa',
  rejected: 'Ditolak',
};

const METHOD_LABELS = {
  bank_transfer: 'Transfer bank',
  qris: 'QRIS',
  ewallet: 'E-wallet',
};

export default function AdminDashboard() {
  const { session } = useAuth();
  const isAdmin = session?.user?.role === 'admin';
  const [summary, setSummary] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [reviewQueue, setReviewQueue] = useState([]);
  const [loading, setLoading] = useState(isAdmin);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [nextSummary, orderResult, queueReview, queueUnderpaid, queueOverpaid] = await Promise.all([
        getAdminSummary(),
        listAdminOrders({ status: 'all', page: 1, pageSize: 8 }),
        listAdminOrders({ status: 'review', page: 1, pageSize: 10 }),
        listAdminOrders({ status: 'underpaid', page: 1, pageSize: 5 }),
        listAdminOrders({ status: 'overpaid', page: 1, pageSize: 5 }),
      ]);
      setSummary(nextSummary);
      setRecentOrders(orderResult.orders);
      setReviewQueue([
        ...queueReview.orders,
        ...queueUnderpaid.orders,
        ...queueOverpaid.orders,
      ]);
    } catch (loadError) {
      setError(loadError.message || 'Dashboard admin gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) loadDashboard();
  }, [isAdmin, loadDashboard]);

  const handleQuickApprove = async (orderId) => {
    setBusyId(orderId);
    setError('');
    setNotice('');
    try {
      await approveAdminOrder(orderId);
      setNotice(`Pesanan ${orderId} disetujui dan paket pelanggan sudah diaktifkan.`);
      await loadDashboard();
    } catch (actionError) {
      setError(actionError.message || 'Pesanan gagal disetujui.');
    } finally {
      setBusyId('');
    }
  };

  if (!isAdmin) return <AdminAccessDenied />;

  return (
    <Layout>
      <section className="container admin-dashboard">
        <AdminNav pendingReviews={summary?.pendingReviews || 0} />

        <header className="admin-dashboard__header">
          <div>
            <div className="eyebrow">RUANG PEMILIK PRIDE · PRODUCTION</div>
            <h1 className="display">Ringkasan bisnis.</h1>
            <p>Pantau pendapatan, antrian verifikasi transfer & QRIS, pengguna, dan undangan terbit.</p>
          </div>
          <div className="admin-dashboard__actions">
            <button type="button" className="btn" onClick={loadDashboard} disabled={loading}>
              Muat ulang
            </button>
            <Link className="btn btn--primary" to="/admin/payments">
              Kelola pembayaran <span aria-hidden="true">→</span>
            </Link>
          </div>
        </header>

        {!loading && summary && !summary.paymentConfigured && (
          <div className="admin-alert-banner" role="alert">
            <div>
              <strong>Metode pembayaran belum aktif!</strong>
              <p>Atur nomor rekening bank atau QRIS Anda terlebih dahulu agar pelanggan dapat melakukan checkout.</p>
            </div>
            <Link className="btn btn--primary btn--sm" to="/admin/settings">
              Atur Rekening &amp; QRIS
            </Link>
          </div>
        )}

        {error && <p className="error-text" role="alert">{error}</p>}
        {notice && <p className="admin-payments__notice" role="status">{notice}</p>}

        <section className="admin-dashboard__metrics" aria-label="Metrik bisnis Pride">
          {METRICS.map((metric) => {
            const value = summary?.[metric.key];
            return (
              <article className="admin-dashboard__metric" key={metric.key}>
                <span>{metric.label}</span>
                <strong>
                  {loading || value === undefined ? '—' : metric.format(value, summary)}
                </strong>
              </article>
            );
          })}
        </section>

        <div className="admin-split-grid">
          <section className="admin-dashboard__orders">
            <header className="admin-dashboard__orders-header">
              <div>
                <div className="eyebrow">ANTREAN VERIFIKASI</div>
                <h2 className="display">Perlu tindakan ({reviewQueue.length})</h2>
              </div>
              <Link className="text-link" to="/admin/payments">
                Buka semua <span aria-hidden="true">→</span>
              </Link>
            </header>

            {loading && <p className="admin-dashboard__empty" role="status">Memuat antrean…</p>}
            {!loading && reviewQueue.length === 0 && (
              <p className="admin-dashboard__empty">Tidak ada pembayaran yang menunggu verifikasi.</p>
            )}
            {!loading && reviewQueue.length > 0 && (
              <div className="admin-queue-list">
                {reviewQueue.map((order) => {
                  const waHref = formatWhatsappHref(order.contactPhone);
                  return (
                    <article className="admin-queue-item" key={order.id}>
                      <div className="admin-queue-item__info">
                        <div className="admin-queue-item__top">
                          <span className={`admin-order-status admin-order-status--${order.status}`}>
                            {STATUS_LABELS[order.status] || order.status}
                          </span>
                          <strong>{formatPackagePrice(order.transferAmount ?? order.amount)}</strong>
                        </div>
                        <div className="admin-queue-item__meta">
                          <strong>{order.user?.name || order.user?.email || 'Pelanggan'}</strong>
                          <span>
                            Paket {getPackage(order.plan)?.name || order.plan} · {METHOD_LABELS[order.paymentMethod] || order.paymentMethod}
                            {order.transferSenderName ? ` · a.n. ${order.transferSenderName}` : ''}
                            {order.transferReference ? ` · Ref: ${order.transferReference}` : ''}
                          </span>
                        </div>
                      </div>
                      <div className="admin-queue-item__actions">
                        {order.status === 'review' && (
                          <button
                            type="button"
                            className="btn btn--primary btn--sm"
                            disabled={busyId === order.id}
                            onClick={() => handleQuickApprove(order.id)}
                          >
                            {busyId === order.id ? 'Memproses…' : 'Setujui'}
                          </button>
                        )}
                        {waHref && (
                          <a className="btn btn--sm" href={waHref} target="_blank" rel="noreferrer">
                            WA
                          </a>
                        )}
                        <Link className="text-link" to="/admin/payments">
                          Detail
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="admin-dashboard__orders">
            <header className="admin-dashboard__orders-header">
              <div>
                <div className="eyebrow">PERFORMA PAKET</div>
                <h2 className="display">Penjualan &amp; status</h2>
              </div>
              <Link className="text-link" to="/admin/settings">
                Pengaturan bayar →
              </Link>
            </header>

            <div className="admin-breakdown-list">
              {(summary?.planBreakdown || []).length > 0 ? (
                summary.planBreakdown.map((item) => (
                  <div className="admin-breakdown-row" key={item.plan}>
                    <div>
                      <strong>Paket {getPackage(item.plan)?.name || item.plan}</strong>
                      <small>{item.count} transaksi lunas</small>
                    </div>
                    <strong>{formatPackagePrice(item.revenue)}</strong>
                  </div>
                ))
              ) : (
                <p className="admin-dashboard__empty">Belum ada transaksi lunas.</p>
              )}
            </div>

            <div className="admin-method-pills">
              <span>Metode aktif saat ini:</span>
              {summary?.activePaymentMethods?.length ? (
                summary.activePaymentMethods.map((m) => (
                  <span className="admin-order-status admin-order-status--paid" key={m}>
                    {METHOD_LABELS[m] || m}
                  </span>
                ))
              ) : (
                <span className="admin-order-status admin-order-status--rejected">Belum ada metode aktif</span>
              )}
            </div>
          </section>
        </div>

        <section className="admin-dashboard__orders" style={{ marginTop: 22 }}>
          <header className="admin-dashboard__orders-header">
            <div>
              <div className="eyebrow">AKTIVITAS TERBARU</div>
              <h2 className="display">Pesanan terbaru</h2>
            </div>
            <Link className="text-link" to="/admin/payments">
              Lihat semua pesanan <span aria-hidden="true">→</span>
            </Link>
          </header>

          {loading && <p className="admin-dashboard__empty" role="status">Memuat aktivitas…</p>}
          {!loading && recentOrders.length === 0 && (
            <p className="admin-dashboard__empty">Belum ada pesanan.</p>
          )}
          {!loading && recentOrders.length > 0 && (
            <div className="admin-dashboard__table-wrap">
              <table className="admin-dashboard__table">
                <thead>
                  <tr>
                    <th>Pesanan</th>
                    <th>Pelanggan</th>
                    <th>Metode</th>
                    <th>Paket</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Dibuat</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td><span className="admin-dashboard__order-id">{order.id}</span></td>
                      <td>
                        <strong>{order.user?.name || '—'}</strong>
                        <small>{order.user?.email || '—'}</small>
                      </td>
                      <td>{METHOD_LABELS[order.paymentMethod] || order.paymentMethod || '—'}</td>
                      <td>{getPackage(order.plan)?.name || order.plan || '—'}</td>
                      <td>{formatPackagePrice(order.amount)}</td>
                      <td>
                        <span className={`admin-order-status admin-order-status--${order.status}`}>
                          {STATUS_LABELS[order.status] || order.status}
                        </span>
                      </td>
                      <td>{new Date(order.createdAt).toLocaleDateString('id-ID')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </section>
    </Layout>
  );
}
