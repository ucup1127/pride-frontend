import { useCallback, useEffect, useState } from 'react';
import { formatWhatsappHref } from '../components/AdminNav';
import AdminShell from '../components/AdminShell';
import { ConfirmDialog, useToast } from '../components/Feedback';
import { formatPackagePrice, getPackage } from '../data/packages';
import {
  approveAdminOrder,
  getAdminSummary,
  listAdminOrders,
  refundAdminOrder,
  rejectAdminOrder,
} from '../services/api';

const PAGE_SIZE = 20;
const STATUS_LABELS = {
  all: 'Semua status',
  pending: 'Menunggu pembayaran',
  review: 'Menunggu verifikasi',
  underpaid: 'Nominal kurang',
  overpaid: 'Nominal lebih',
  paid: 'Sudah dibayar',
  refunded: 'Refund tercatat',
  expired: 'Kedaluwarsa',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan pelanggan',
};

const METHOD_LABELS = {
  bank_transfer: 'Transfer bank',
  qris: 'QRIS',
  ewallet: 'E-wallet',
};

const SUMMARY_CARDS = [
  { key: 'totalOrders', label: 'Total pesanan', format: (value) => value },
  { key: 'pendingReviews', label: 'Perlu verifikasi', format: (value) => value, highlight: true },
  { key: 'paidOrders', label: 'Pesanan disetujui', format: (value) => value },
  { key: 'netRevenue', label: 'Penerimaan bersih', format: formatPackagePrice },
];

export default function AdminPayments() {
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [forms, setForms] = useState({});
  const [rejectNotes, setRejectNotes] = useState({});
  const [status, setStatus] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [pendingApproveOrder, setPendingApproveOrder] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadSummary = useCallback(async ({ force = false } = {}) => {
    try {
      setSummary(await getAdminSummary({ force }));
    } catch {
      // Error ringkasan ditangani di loadOrders
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await listAdminOrders({
        status,
        search,
        page,
        pageSize: PAGE_SIZE,
      });
      setOrders(result.orders || []);
      setTotal(result.total || 0);
    } catch (loadError) {
      setError(loadError.message || 'Daftar pesanan gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [status, search, page]);

  useEffect(() => {
    loadSummary();
    loadOrders();
  }, [loadOrders, loadSummary]);

  const reload = async ({ forceSummary = true } = {}) => {
    await Promise.all([loadSummary({ force: forceSummary }), loadOrders()]);
  };

  const updateForm = (orderId, field, value) => {
    setForms((current) => ({
      ...current,
      [orderId]: { ...current[orderId], [field]: value },
    }));
  };

  const confirmApprove = async () => {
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
      await reload({ forceSummary: true });
    } catch (actionError) {
      const errMsg = actionError.message || 'Pesanan gagal disetujui.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setBusyId('');
    }
  };

  const reject = async (order) => {
    const note = (rejectNotes[order.id] || '').trim();
    if (note.length < 3) {
      const errMsg = 'Tuliskan alasan penolakan minimal 3 karakter.';
      setError(errMsg);
      toast.error(errMsg);
      return;
    }
    setBusyId(order.id);
    setError('');
    setNotice('');
    try {
      await rejectAdminOrder(order.id, { note });
      const okMsg = `Pesanan ${order.id} ditolak dengan catatan untuk pelanggan.`;
      setNotice(okMsg);
      toast.info(okMsg);
      await reload({ forceSummary: true });
    } catch (actionError) {
      const errMsg = actionError.message || 'Pesanan gagal ditolak.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setBusyId('');
    }
  };

  const refund = async (order) => {
    const form = forms[order.id] || {};
    setBusyId(order.id);
    setError('');
    setNotice('');
    try {
      await refundAdminOrder(order.id, {
        refundAmount: Number(form.refundAmount ?? order.transferAmount),
        adminFee: Number(form.adminFee || 0),
        note: (form.note || '').trim(),
      });
      const okMsg = `Refund pesanan ${order.id} berhasil dicatat.`;
      setNotice(okMsg);
      toast.success(okMsg);
      await reload({ forceSummary: true });
    } catch (actionError) {
      const errMsg = actionError.message || 'Refund gagal dicatat.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setBusyId('');
    }
  };

  const applySearch = (event) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstItem = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(page * PAGE_SIZE, total);

  return (
    <AdminShell
      pendingReviews={summary?.pendingReviews || 0}
      onRefresh={() => reload({ forceSummary: true })}
      refreshing={loading}
    >
      <div className="adm-greeting">
        <div>
          <h1>Verifikasi Pembayaran &amp; Pesanan</h1>
          <p>Cocokkan mutasi rekening/QRIS dengan bukti bayar pelanggan, lalu setujui, tolak, atau catat refund.</p>
        </div>
      </div>

      {error && <div className="adm-alert adm-alert--error" role="alert">{error}</div>}
      {notice && <div className="adm-alert adm-alert--ok" role="status">{notice}</div>}

      <section className="adm-kpi-strip">
        {SUMMARY_CARDS.map((card) => (
          <article
            key={card.key}
            className={`adm-card adm-kpi-card${card.highlight ? ' adm-kpi-card--coral' : ''}`}
          >
            <div className="adm-kpi-head">
              <span>{card.label}</span>
            </div>
            <strong>
              {summary?.[card.key] === undefined ? '—' : card.format(summary[card.key])}
            </strong>
          </article>
        ))}
      </section>

      <section className="adm-card">
        <div className="adm-table-header">
          <div>
            <h3>Daftar Pesanan ({total.toLocaleString('id-ID')})</h3>
            <p>Gunakan filter status untuk fokus memeriksa transaksi yang menunggu konfirmasi</p>
          </div>
          <form className="adm-table-controls" onSubmit={applySearch}>
            <input
              className="adm-search-input"
              type="search"
              placeholder="ID, nama, email, pengirim, referensi, WA…"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
            <select
              className="adm-select-pill"
              aria-label="Filter status pesanan"
              value={status}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value);
              }}
            >
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option value={value} key={value}>{label}</option>
              ))}
            </select>
            <button className="adm-btn-dark" type="submit">Cari</button>
          </form>
        </div>

        {loading && <p className="adm-empty-inline" role="status">Memuat pesanan…</p>}
        {!loading && orders.length === 0 && (
          <p className="adm-empty-inline">Tidak ada pesanan untuk filter ini.</p>
        )}

        <div className="adm-order-cards">
          {!loading && orders.map((order) => {
            const form = forms[order.id] || {};
            const planName = getPackage(order.plan)?.name || order.plan || 'Paket tidak dikenal';
            const canRefund = ['review', 'underpaid', 'overpaid'].includes(order.status)
              && order.transferAmount !== null;
            const canReject = ['pending', 'review', 'underpaid', 'overpaid'].includes(order.status);
            const waHref = formatWhatsappHref(order.contactPhone);

            return (
              <article className="adm-order-card" key={order.id}>
                <header className="adm-order-card__head">
                  <div>
                    <span className={`adm-status-dot adm-status-dot--${order.status}`}>
                      <i />
                      {STATUS_LABELS[order.status] || order.status}
                    </span>
                    <h4>Paket {planName}</h4>
                    <small>Pesanan {order.id} · {new Date(order.createdAt).toLocaleString('id-ID')}</small>
                  </div>
                  <strong className="adm-order-card__amount">{formatPackagePrice(order.amount)}</strong>
                </header>

                <dl className="adm-order-card__grid">
                  <div><dt>Pelanggan</dt><dd>{order.user?.name || '—'} · {order.user?.email || '—'}</dd></div>
                  <div><dt>Metode</dt><dd>{METHOD_LABELS[order.paymentMethod] || order.paymentMethod || '—'}</dd></div>
                  <div><dt>Nominal dilaporkan</dt><dd>{order.transferAmount === null ? 'Belum dilaporkan' : formatPackagePrice(order.transferAmount)}</dd></div>
                  <div><dt>Pengirim / referensi</dt><dd>{order.transferSenderName || '—'} · {order.transferReference || '—'}</dd></div>
                  <div><dt>Waktu pembayaran</dt><dd>{order.transferDate ? new Date(order.transferDate).toLocaleString('id-ID') : '—'}</dd></div>
                  <div>
                    <dt>WhatsApp pelanggan</dt>
                    <dd className="payment-copy-row">
                      <span>{order.contactPhone || '—'}</span>
                      {waHref && (
                        <a className="adm-text-link" href={waHref} target="_blank" rel="noreferrer">
                          Chat WA ↗
                        </a>
                      )}
                    </dd>
                  </div>
                  {(order.reviewNote || order.refundAmount !== null) && (
                    <div>
                      <dt>Catatan / refund</dt>
                      <dd>
                        {order.reviewNote || '—'}
                        {order.refundAmount !== null ? ` · Refund ${formatPackagePrice(order.refundAmount || 0)} · Biaya ${formatPackagePrice(order.adminFee || 0)}` : ''}
                      </dd>
                    </div>
                  )}
                  {order.transferProofUrl && (
                    <div className="admin-proof-box">
                      <dt>Bukti pembayaran</dt>
                      <dd>
                        <a href={order.transferProofUrl} target="_blank" rel="noreferrer" className="admin-proof-link">
                          <img src={order.transferProofUrl} alt={`Bukti transfer ${order.id}`} />
                          <span>Buka ukuran penuh ↗</span>
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="adm-order-card__actions">
                  {order.status === 'review' && (
                    <button
                      className="adm-btn-coral"
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => setPendingApproveOrder(order)}
                    >
                      {busyId === order.id ? 'Memproses…' : 'Setujui & Aktifkan Paket'}
                    </button>
                  )}

                  {canReject && (
                    <details className="adm-details-box">
                      <summary>Tolak pembayaran</summary>
                      <form
                        className="adm-inline-form"
                        onSubmit={(event) => {
                          event.preventDefault();
                          reject(order);
                        }}
                      >
                        <textarea
                          className="adm-input"
                          rows="2"
                          placeholder="Alasan penolakan (misal: mutasi belum masuk / referensi salah)"
                          value={rejectNotes[order.id] || ''}
                          onChange={(event) => setRejectNotes((prev) => ({ ...prev, [order.id]: event.target.value }))}
                          required
                        />
                        <button className="adm-btn-ghost" type="submit" disabled={busyId === order.id}>
                          {busyId === order.id ? 'Menolak…' : 'Konfirmasi Tolak'}
                        </button>
                      </form>
                    </details>
                  )}

                  {canRefund && (
                    <details className="adm-details-box">
                      <summary>Catat refund</summary>
                      <form
                        className="adm-inline-form"
                        onSubmit={(event) => {
                          event.preventDefault();
                          refund(order);
                        }}
                      >
                        <div className="adm-inline-grid-2">
                          <label className="adm-field">
                            <span>Jumlah refund</span>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={form.refundAmount ?? order.transferAmount}
                              onChange={(event) => updateForm(order.id, 'refundAmount', event.target.value)}
                              required
                            />
                          </label>
                          <label className="adm-field">
                            <span>Biaya admin aktual</span>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={form.adminFee ?? '0'}
                              onChange={(event) => updateForm(order.id, 'adminFee', event.target.value)}
                              required
                            />
                          </label>
                        </div>
                        <textarea
                          className="adm-input"
                          rows="2"
                          placeholder="Catatan refund untuk pelanggan"
                          value={form.note || ''}
                          onChange={(event) => updateForm(order.id, 'note', event.target.value)}
                          required
                        />
                        <button className="adm-btn-ghost" type="submit" disabled={busyId === order.id}>
                          {busyId === order.id ? 'Menyimpan…' : 'Simpan Refund'}
                        </button>
                      </form>
                    </details>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <footer className="adm-pagination">
          <span>Menampilkan {firstItem}–{lastItem} dari {total}</span>
          <div>
            <button className="adm-btn-xs" type="button" disabled={page <= 1 || loading} onClick={() => setPage((v) => v - 1)}>
              Sebelumnya
            </button>
            <span>Halaman {page} / {pageCount}</span>
            <button className="adm-btn-xs" type="button" disabled={page >= pageCount || loading} onClick={() => setPage((v) => v + 1)}>
              Berikutnya
            </button>
          </div>
        </footer>
      </section>
      <ConfirmDialog
        open={Boolean(pendingApproveOrder)}
        eyebrow="VERIFIKASI PEMBAYARAN"
        title="Setujui & aktifkan paket pelanggan?"
        description={
          pendingApproveOrder
            ? `Konfirmasi pembayaran sebesar ${formatPackagePrice(pendingApproveOrder.transferAmount ?? pendingApproveOrder.amount)} dan aktifkan paket ${getPackage(pendingApproveOrder.plan)?.name || pendingApproveOrder.plan} untuk ${pendingApproveOrder.user?.name || pendingApproveOrder.user?.email || 'pelanggan'}?`
            : ''
        }
        confirmLabel="Ya, verifikasi & aktifkan"
        cancelLabel="Batal"
        busy={Boolean(busyId)}
        onCancel={() => setPendingApproveOrder(null)}
        onConfirm={confirmApprove}
      />
    </AdminShell>
  );
}
