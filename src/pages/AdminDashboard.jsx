import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { formatWhatsappHref } from '../components/AdminNav';
import AdminShell from '../components/AdminShell';
import { ConfirmDialog, useToast } from '../components/Feedback';
import { formatPackagePrice, getPackage } from '../data/packages';
import {
  approveAdminOrder,
  getAdminSummary,
  listAdminAuditLogs,
  listAdminOrders,
} from '../services/api';

const STATUS_LABELS = {
  pending: 'Menunggu',
  review: 'Verifikasi',
  underpaid: 'Kurang',
  overpaid: 'Lebih',
  paid: 'Disetujui',
  refunded: 'Refund',
  expired: 'Kedaluwarsa',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan',
};

const METHOD_LABELS = {
  bank_transfer: 'Transfer Bank',
  qris: 'QRIS',
  ewallet: 'E-Wallet',
};

const AUDIT_LABELS = {
  ADMIN_LOGIN_SUCCESS: 'Login admin berhasil',
  ADMIN_LOGIN_FAILED: 'Percobaan login gagal',
  ADMIN_LOGIN_LOCKED: 'Akun admin terkunci (5x gagal)',
  ADMIN_LOGIN_DENIED: 'Akses login ditolak',
  ADMIN_LOGOUT_ALL: 'Semua sesi admin dicabut',
  ADMIN_2FA_ENABLED: '2FA Authenticator diaktifkan',
  ADMIN_2FA_DISABLED: '2FA Authenticator dinonaktifkan',
  ORDER_APPROVED: 'Pembayaran disetujui',
  ORDER_REJECTED: 'Pembayaran ditolak',
  ORDER_REFUNDED: 'Refund dicatat',
  USER_ROLE_UPDATED: 'Role pengguna diubah',
  USER_PACKAGE_ASSIGNED: 'Paket pengguna diperbarui',
  ADMIN_RESET_LINK_CREATED: 'Link reset sandi dibuat',
  PAYMENT_SETTINGS_UPDATED: 'Rekening / QRIS diperbarui',
};

export default function AdminDashboard() {
  const { adminSession } = useAuth();
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [pendingApproveOrder, setPendingApproveOrder] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadDashboard = useCallback(async ({ force = false } = {}) => {
    setLoading(true);
    setError('');
    try {
      const [nextSummary, orderResult, auditResult] = await Promise.all([
        getAdminSummary({ force }),
        listAdminOrders({ status: 'all', page: 1, pageSize: 12, light: true }),
        listAdminAuditLogs({ page: 1, pageSize: 6 }),
      ]);
      setSummary(nextSummary);
      setRecentOrders(orderResult.orders || []);
      setAuditLogs(auditResult.logs || []);
    } catch (loadError) {
      setError(loadError.message || 'Dashboard admin gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const confirmQuickApprove = async () => {
    if (!pendingApproveOrder) return;
    const order = pendingApproveOrder;
    setBusyId(order.id);
    setError('');
    setNotice('');
    try {
      await approveAdminOrder(order.id);
      const okMsg = `Pesanan ${order.id} disetujui dan paket ${getPackage(order.plan)?.name || order.plan} aktif untuk ${order.user?.name || order.user?.email || 'pelanggan'}.`;
      setNotice(okMsg);
      toast.success(okMsg);
      setPendingApproveOrder(null);
      await loadDashboard({ force: true });
    } catch (actionError) {
      const errMsg = actionError.message || 'Pesanan gagal disetujui.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setBusyId('');
    }
  };

  const adminName = adminSession?.user?.name || adminSession?.user?.email?.split('@')[0] || 'Pemilik';
  const activeMethods = new Set(summary?.activePaymentMethods || []);

  const visibleOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recentOrders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!q) return true;
      return [order.id, order.user?.name, order.user?.email, order.contactPhone, order.transferSenderName]
        .some((val) => String(val || '').toLowerCase().includes(q));
    });
  }, [recentOrders, searchQuery, statusFilter]);

  const series = summary?.monthlySeries || [];
  const maxMonthTotal = Math.max(
    1,
    ...series.map((item) => (item.paidRevenue || 0) + (item.pendingAmount || 0)),
  );

  const totalOrders = summary?.totalOrders || 0;
  const paidCount = summary?.paidOrders || 0;
  const completionPct = totalOrders > 0 ? Math.round((paidCount / totalOrders) * 100) : 0;

  return (
    <AdminShell
      pendingReviews={summary?.pendingReviews || 0}
      onRefresh={() => loadDashboard({ force: true })}
      refreshing={loading}
    >
      <div className="adm-greeting">
        <div>
          <h1>Selamat datang, {adminName}</h1>
          <p>Pantau penerimaan, verifikasi transfer &amp; QRIS, dan keamanan ruang pemilik Pride.</p>
        </div>
        {!adminSession?.user?.totpEnabled && (
          <Link to="/admin/settings#keamanan-2fa" className="adm-security-pill">
            <span>🛡</span>
            <span>Aktifkan 2FA Authenticator</span>
          </Link>
        )}
      </div>

      {!loading && summary && !summary.paymentConfigured && (
        <div className="adm-banner-warn" role="alert">
          <div>
            <strong>Rekening Bank &amp; QRIS belum aktif</strong>
            <p>Atur metode pembayaran milik Anda terlebih dahulu agar pelanggan bisa checkout.</p>
          </div>
          <Link to="/admin/settings" className="adm-btn-dark">
            Atur Rekening &amp; QRIS
          </Link>
        </div>
      )}

      {error && <div className="adm-alert adm-alert--error" role="alert">{error}</div>}
      {notice && <div className="adm-alert adm-alert--ok" role="status">{notice}</div>}

      {/* Row 1: Finexy-inspired 3-column bento */}
      <section className="adm-bento-top">
        {/* Hero Balance & Payment Channels Card */}
        <article className="adm-card adm-balance-card">
          <div className="adm-card-head">
            <span>Penerimaan Bersih</span>
            <span className="adm-chip-soft">IDR</span>
          </div>
          <div className="adm-balance-value">
            {loading || summary?.netRevenue === undefined ? '—' : formatPackagePrice(summary.netRevenue)}
          </div>
          <div className="adm-balance-sub">
            <span className="adm-badge-up">{summary?.publishedInvitations ?? 0} undangan terbit</span>
            <span>dari {summary?.totalInvitations ?? 0} undangan</span>
          </div>

          <div className="adm-balance-actions">
            <Link to="/admin/payments" className="adm-btn-dark">
              ⇄ Verifikasi ({summary?.pendingReviews ?? 0})
            </Link>
            <Link to="/admin/settings" className="adm-btn-ghost">
              ⚙ Rekening &amp; QRIS
            </Link>
          </div>

          <div className="adm-mini-section-title">Kanal Pembayaran · {activeMethods.size} aktif</div>
          <div className="adm-mini-grid">
            {[
              { id: 'bank_transfer', label: 'Bank', hint: 'Transfer manual' },
              { id: 'qris', label: 'QRIS', hint: 'Scan QR statis' },
              { id: 'ewallet', label: 'E-Wallet', hint: 'Opsional' },
            ].map((ch) => {
              const isOn = activeMethods.has(ch.id);
              return (
                <Link to="/admin/settings" key={ch.id} className="adm-mini-card">
                  <strong>{ch.label}</strong>
                  <small>{ch.hint}</small>
                  <span className={`adm-status-text ${isOn ? 'is-on' : 'is-off'}`}>
                    {isOn ? 'Aktif' : 'Nonaktif'}
                  </span>
                </Link>
              );
            })}
          </div>
        </article>

        {/* 2x2 KPI Cards (Top-left orange gradient highlight like reference) */}
        <div className="adm-kpi-grid">
          <article className="adm-card adm-kpi-card adm-kpi-card--coral">
            <div className="adm-kpi-head">
              <span>Pembayaran Disetujui</span>
              <span className="adm-kpi-icon">↗</span>
            </div>
            <strong>
              {loading || summary?.grossRevenue === undefined ? '—' : formatPackagePrice(summary.grossRevenue)}
            </strong>
            <small>{summary?.paidOrders ?? 0} pesanan lunas</small>
          </article>

          <article className="adm-card adm-kpi-card">
            <div className="adm-kpi-head">
              <span>Perlu Verifikasi</span>
              <span className="adm-kpi-icon">⏱</span>
            </div>
            <strong>{loading ? '—' : (summary?.pendingReviews ?? 0)}</strong>
            <small>{summary?.pendingOrders ?? 0} menunggu transfer</small>
          </article>

          <article className="adm-card adm-kpi-card">
            <div className="adm-kpi-head">
              <span>Paket Aktif</span>
              <span className="adm-kpi-icon">✦</span>
            </div>
            <strong>{loading ? '—' : (summary?.activePackages ?? 0)}</strong>
            <small>{summary?.refundedOrders ?? 0} transaksi refund</small>
          </article>

          <article className="adm-card adm-kpi-card">
            <div className="adm-kpi-head">
              <span>Total Pengguna</span>
              <span className="adm-kpi-icon">◎</span>
            </div>
            <strong>{loading ? '—' : (summary?.users ?? 0)}</strong>
            <small>{summary?.totalOrders ?? 0} total pesanan</small>
          </article>
        </div>

        {/* Stacked Bar Chart Card */}
        <article className="adm-card adm-chart-card">
          <div className="adm-card-head">
            <div>
              <h3>Tren Pendapatan</h3>
              <p>Ringkasan 6 bulan terakhir (Lunas vs Antrean)</p>
            </div>
            <div className="adm-chart-legend">
              <span><i className="is-dark" /> Lunas</span>
              <span><i className="is-coral" /> Antrean</span>
            </div>
          </div>

          <div className="adm-bars">
            {series.length > 0 ? (
              series.map((item) => {
                const paidPct = Math.round(((item.paidRevenue || 0) / maxMonthTotal) * 100);
                const pendingPct = Math.round(((item.pendingAmount || 0) / maxMonthTotal) * 100);
                return (
                  <div className="adm-bar-col" key={item.key} title={`${item.label}: Lunas ${formatPackagePrice(item.paidRevenue)} | Antrean ${formatPackagePrice(item.pendingAmount)}`}>
                    <div className="adm-bar-track">
                      <div className="adm-bar-stack">
                        {pendingPct > 0 && (
                          <div className="adm-bar-seg adm-bar-seg--coral" style={{ height: `${Math.max(8, pendingPct)}%` }} />
                        )}
                        {paidPct > 0 && (
                          <div className="adm-bar-seg adm-bar-seg--dark" style={{ height: `${Math.max(8, paidPct)}%` }} />
                        )}
                        {paidPct === 0 && pendingPct === 0 && (
                          <div className="adm-bar-seg adm-bar-seg--empty" style={{ height: '6%' }} />
                        )}
                      </div>
                    </div>
                    <span>{item.label}</span>
                  </div>
                );
              })
            ) : (
              <p className="adm-empty-inline">Belum ada data transaksi 6 bulan terakhir.</p>
            )}
          </div>
        </article>
      </section>

      {/* Row 2: Bottom Asymmetric Bento */}
      <section className="adm-bento-bottom">
        <div className="adm-bottom-left">
          <article className="adm-card">
            <div className="adm-card-head">
              <div>
                <h3>Rasio Konversi Pembayaran</h3>
                <p>Persentase pesanan yang sudah lunas dan aktif</p>
              </div>
              <strong>{completionPct}%</strong>
            </div>
            <div className="adm-progress-track">
              <div className="adm-progress-fill" style={{ width: `${completionPct}%` }} />
            </div>
            <div className="adm-progress-meta">
              <span>{paidCount} pesanan lunas</span>
              <span>dari {totalOrders} total pesanan</span>
            </div>

            <div className="adm-package-list">
              {(summary?.planBreakdown || []).length > 0 ? (
                summary.planBreakdown.map((item) => (
                  <div className="adm-package-row" key={item.plan}>
                    <span>Paket {getPackage(item.plan)?.name || item.plan} ({item.count})</span>
                    <strong>{formatPackagePrice(item.revenue)}</strong>
                  </div>
                ))
              ) : (
                <p className="adm-empty-inline">Belum ada paket terbayar.</p>
              )}
            </div>
          </article>

          <article className="adm-card">
            <div className="adm-card-head">
              <div>
                <h3>Audit Keamanan Admin</h3>
                <p>Jejak akses &amp; perubahan sensitif terbaru</p>
              </div>
              <Link to="/admin/settings#keamanan-2fa" className="adm-text-link">Keamanan →</Link>
            </div>
            {auditLogs.length > 0 ? (
              <ul className="adm-audit-list">
                {auditLogs.map((log) => (
                  <li key={log.id}>
                    <div>
                      <strong>{AUDIT_LABELS[log.action] || log.action}</strong>
                      <small>{log.detail || log.admin?.email || 'Sistem'}</small>
                    </div>
                    <span>{new Date(log.createdAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="adm-empty-inline">Belum ada catatan aktivitas keamanan.</p>
            )}
          </article>
        </div>

        {/* Recent Activities Table */}
        <article className="adm-card adm-table-card">
          <div className="adm-table-header">
            <div>
              <h3>Aktivitas Pesanan Terbaru</h3>
              <p>Klik Setujui untuk verifikasi instan nominal tepat</p>
            </div>
            <div className="adm-table-controls">
              <input
                type="search"
                className="adm-search-input"
                placeholder="Cari nama, email, atau ID…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <select
                className="adm-select-pill"
                aria-label="Filter status pesanan"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">Semua status</option>
                <option value="review">Perlu verifikasi</option>
                <option value="pending">Menunggu bayar</option>
                <option value="paid">Disetujui</option>
                <option value="underpaid">Nominal kurang</option>
                <option value="overpaid">Nominal lebih</option>
              </select>
            </div>
          </div>

          {loading ? (
            <p className="adm-empty-inline" role="status">Memuat pesanan…</p>
          ) : visibleOrders.length === 0 ? (
            <p className="adm-empty-inline">Tidak ada pesanan yang cocok.</p>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>ID Pesanan</th>
                    <th>Pelanggan</th>
                    <th>Paket &amp; Metode</th>
                    <th>Nominal</th>
                    <th>Status</th>
                    <th>Tanggal</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleOrders.map((order) => {
                    const waHref = formatWhatsappHref(order.contactPhone);
                    return (
                      <tr key={order.id}>
                        <td><span className="adm-mono-id">{order.id}</span></td>
                        <td>
                          <strong>{order.user?.name || 'Pelanggan'}</strong>
                          <small>{order.user?.email || '—'}</small>
                        </td>
                        <td>
                          <strong>{getPackage(order.plan)?.name || order.plan}</strong>
                          <small>{METHOD_LABELS[order.paymentMethod] || order.paymentMethod || '—'}</small>
                        </td>
                        <td><strong>{formatPackagePrice(order.amount)}</strong></td>
                        <td>
                          <span className={`adm-status-dot adm-status-dot--${order.status}`}>
                            <i />
                            {STATUS_LABELS[order.status] || order.status}
                          </span>
                        </td>
                        <td>{new Date(order.createdAt).toLocaleDateString('id-ID')}</td>
                        <td>
                          <div className="adm-row-actions">
                            {order.status === 'review' && (
                              <button
                                type="button"
                                className="adm-btn-coral-xs"
                                disabled={busyId === order.id}
                                onClick={() => setPendingApproveOrder(order)}
                              >
                                {busyId === order.id ? '…' : 'Setujui'}
                              </button>
                            )}
                            {waHref && (
                              <a className="adm-btn-xs" href={waHref} target="_blank" rel="noreferrer">
                                WA
                              </a>
                            )}
                            <Link className="adm-btn-xs" to="/admin/payments">
                              Detail
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </section>
      <ConfirmDialog
        open={Boolean(pendingApproveOrder)}
        eyebrow="VERIFIKASI PEMBAYARAN"
        title="Setujui & aktifkan paket?"
        description={
          pendingApproveOrder
            ? `Aktifkan paket ${getPackage(pendingApproveOrder.plan)?.name || pendingApproveOrder.plan} (${formatPackagePrice(pendingApproveOrder.amount)}) untuk ${pendingApproveOrder.user?.name || pendingApproveOrder.user?.email || 'pelanggan'}?`
            : ''
        }
        confirmLabel="Ya, setujui pembayaran"
        cancelLabel="Batal"
        busy={Boolean(busyId)}
        onCancel={() => setPendingApproveOrder(null)}
        onConfirm={confirmQuickApprove}
      />
    </AdminShell>
  );
}
