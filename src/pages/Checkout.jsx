import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../auth';
import { formatPackagePrice, getPackage, PACKAGES } from '../data/packages';
import {
  cancelManualOrder,
  createManualOrder,
  getManualOrder,
  getPackageAccess,
  getPaymentOptions,
  submitManualTransfer,
} from '../services/api';
import { readAndCompressImage } from '../utils/image';

const STATUS_LABELS = {
  pending: 'Menunggu pembayaran',
  review: 'Pembayaran dilaporkan · menunggu verifikasi admin',
  underpaid: 'Nominal kurang · paket belum aktif',
  overpaid: 'Nominal lebih · menunggu pemeriksaan admin',
  paid: 'Pembayaran disetujui · paket aktif',
  refunded: 'Refund telah dicatat admin',
  rejected: 'Pembayaran belum dapat diverifikasi',
  expired: 'Pesanan kedaluwarsa',
  cancelled: 'Pesanan dibatalkan',
};

const METHOD_LABELS = {
  bank_transfer: 'Transfer bank',
  qris: 'QRIS',
  ewallet: 'E-wallet',
};

function toLocalDateTimeValue(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export default function Checkout() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { session } = useAuth();
  const packageId = params.get('paket') || localStorage.getItem('pride-plan') || 'basic';
  const plan = getPackage(packageId) || PACKAGES[0];
  const orderId = params.get('order');

  const [methods, setMethods] = useState([]);
  const [methodsLoading, setMethodsLoading] = useState(true);
  const [method, setMethod] = useState('');
  const [phone, setPhone] = useState('');
  const [senderName, setSenderName] = useState('');
  const [transferAmount, setTransferAmount] = useState(String(plan.price));
  const [reference, setReference] = useState('');
  const [transferDate, setTransferDate] = useState(() => toLocalDateTimeValue(new Date()));
  const [proofImageUrl, setProofImageUrl] = useState('');
  const [activePackage, setActivePackage] = useState(null);
  const [order, setOrder] = useState(null);
  const displayedPlan = getPackage(order?.plan) || plan;
  const [instructions, setInstructions] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copiedField, setCopiedField] = useState('');

  useEffect(() => {
    if (!session) {
      const returnTo = `/checkout?paket=${plan.id}${orderId ? `&order=${encodeURIComponent(orderId)}` : ''}`;
      navigate(`/masuk?paket=${encodeURIComponent(plan.id)}`, {
        replace: true,
        state: { from: returnTo },
      });
    }
  }, [session, plan.id, orderId, navigate]);

  useEffect(() => {
    let active = true;
    setMethodsLoading(true);
    getPaymentOptions()
      .then((available) => {
        if (!active) return;
        setMethods(available);
        setMethod((current) => {
          if (current && available.some((item) => item.method === current)) return current;
          return available[0]?.method || '';
        });
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Metode pembayaran gagal dimuat.');
      })
      .finally(() => {
        if (active) setMethodsLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!session || orderId) return undefined;
    let active = true;
    getPackageAccess()
      .then((res) => {
        if (active && res?.active) setActivePackage(res.package);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [session, orderId]);

  useEffect(() => {
    if (!orderId || !session) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const result = await getManualOrder(orderId);
        if (active) {
          setOrder(result.order);
          setInstructions(result.instructions);
          setTransferAmount(String(result.order.amount));
          localStorage.setItem('pride-last-order', result.order.id);
          localStorage.setItem('pride-last-order-plan', result.order.plan);
        }
      } catch (loadError) {
        if (active) setError(loadError.message || 'Status pesanan gagal dimuat.');
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [orderId, session]);

  const copyText = async (field, value) => {
    if (!value || !navigator?.clipboard) return;
    try {
      await navigator.clipboard.writeText(String(value));
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(''), 2200);
    } catch {
      // Clipboard bisa diblokir oleh browser tertentu.
    }
  };

  const createOrder = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await createManualOrder({ plan: plan.id, paymentMethod: method, phone });
      setOrder(result.order);
      setInstructions(result.instructions);
      setTransferAmount(String(result.order.amount));
      localStorage.setItem('pride-last-order', result.order.id);
      localStorage.setItem('pride-last-order-plan', result.order.plan);
      const next = new URLSearchParams(params);
      next.set('paket', plan.id);
      next.set('order', result.order.id);
      setParams(next, { replace: true });
    } catch (createError) {
      setError(createError.message || 'Pesanan gagal dibuat.');
    } finally {
      setBusy(false);
    }
  };

  const reportTransfer = async (event) => {
    event.preventDefault();
    if (!order) return;
    setError('');
    setBusy(true);
    try {
      const result = await submitManualTransfer(order.id, {
        amount: Number(transferAmount),
        senderName,
        reference,
        transferDate: new Date(transferDate).toISOString(),
        ...(proofImageUrl ? { proofImageUrl } : {}),
      });
      setOrder(result);
    } catch (submitError) {
      setError(submitError.message || 'Laporan pembayaran gagal dikirim.');
    } finally {
      setBusy(false);
    }
  };

  const handleProofUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    try {
      const dataUrl = await readAndCompressImage(file, { maxWidth: 1080, quality: 0.78 });
      setProofImageUrl(dataUrl);
    } catch (uploadError) {
      setError(uploadError.message || 'Gagal memproses gambar bukti bayar.');
    }
  };

  const cancelCurrentOrder = async () => {
    if (!order) return;
    setError('');
    setBusy(true);
    try {
      await cancelManualOrder(order.id);
      setOrder(null);
      setInstructions(null);
      localStorage.removeItem('pride-last-order');
      localStorage.removeItem('pride-last-order-plan');
      const next = new URLSearchParams(params);
      next.delete('order');
      setParams(next, { replace: true });
    } catch (cancelError) {
      setError(cancelError.message || 'Pesanan gagal dibatalkan.');
    } finally {
      setBusy(false);
    }
  };

  const selectedMethod = methods.find((item) => item.method === method);

  return (
    <Layout>
      <section className="container page-head checkout-head">
        <div className="eyebrow">PEMBAYARAN RESMI PRIDE</div>
        <h1 className="display page-head__title">Selesaikan pesananmu.</h1>
        <p className="lead page-head__text">
          Bayar melalui QRIS atau transfer bank ke rekening resmi Pride. Paket aktif setelah admin memverifikasi pembayaran.
        </p>
      </section>

      <section className="container checkout-layout">
        <div className="checkout-panel">
          <div className="checkout-panel__heading">
            <span className="checkout-step" aria-hidden="true">01</span>
            <div>
              <h2 className="display">{order ? 'Instruksi pembayaran' : 'Pilih metode pembayaran'}</h2>
              <p>{order ? `Nomor pesanan ${order.id}` : 'Pilih transfer bank atau scan QRIS.'}</p>
            </div>
          </div>

          {!order && activePackage && (
            <div className="success-note" role="status" style={{ marginBottom: 16 }}>
              <strong>Akun Anda sudah memiliki paket {activePackage.name} aktif.</strong>
              <p>Untuk upgrade paket atau penyesuaian kuota undangan, hubungi admin Pride melalui halaman Bantuan.</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
                <Link className="btn btn--primary btn--sm" to="/dashboard">Buka dashboard</Link>
                <Link className="btn btn--sm" to="/bantuan">Hubungi admin</Link>
              </div>
            </div>
          )}

          {!order && !activePackage && (
            <form onSubmit={createOrder}>
              {methodsLoading ? (
                <p className="hint" role="status">Memuat metode pembayaran…</p>
              ) : methods.length === 0 ? (
                <div className="error-text" role="alert">
                  Metode pembayaran belum diaktifkan oleh admin. Admin perlu mengisi detail rekening bank atau QRIS di Dashboard Admin → Pengaturan Pembayaran.
                </div>
              ) : (
                <>
                  <fieldset className="payment-methods">
                    <legend className="sr-only">Pilih metode pembayaran</legend>
                    {methods.map((option) => (
                      <label
                        className={`payment-option${method === option.method ? ' is-selected' : ''}`}
                        key={option.method}
                      >
                        <input
                          type="radio"
                          name="payment-method"
                          value={option.method}
                          checked={method === option.method}
                          onChange={() => setMethod(option.method)}
                          required
                        />
                        <span className="payment-option__body">
                          <span className="payment-option__title">
                            {METHOD_LABELS[option.method] || option.method} · {option.provider}
                          </span>
                          <span className="payment-option__description">
                            {option.method === 'qris'
                              ? `Scan QRIS (${option.merchantName || 'Pride Studio'}) dan laporkan referensi transaksi.`
                              : `Transfer ke ${option.provider} a.n. ${option.accountHolder} dan kirim bukti referensi.`}
                          </span>
                        </span>
                      </label>
                    ))}
                  </fieldset>

                  <div className="field">
                    <label htmlFor="payment-phone">Nomor WhatsApp untuk pemberitahuan</label>
                    <input
                      id="payment-phone"
                      className="input"
                      type="tel"
                      autoComplete="tel"
                      placeholder="08xxxxxxxxxx"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      required
                    />
                  </div>

                  <button className="btn btn--primary btn--block checkout-submit" type="submit" disabled={busy || !selectedMethod}>
                    {busy ? 'Membuat pesanan…' : 'Tampilkan instruksi pembayaran'}
                  </button>
                </>
              )}
            </form>
          )}

          {order && (
            <div className="manual-payment">
              <div className="checkout-demo-note" role="status">
                <span aria-hidden="true">i</span>
                Status: <strong>{STATUS_LABELS[order.status] || order.status}</strong>
              </div>

              {instructions && order.status === 'pending' && (
                <>
                  {instructions.method === 'qris' ? (
                    <div className="payment-qris-box">
                      <div className="payment-qris-box__header">
                        <strong>{instructions.provider} · {instructions.merchantName || 'Pride Studio'}</strong>
                        <span>Scan menggunakan aplikasi bank atau e-wallet mana pun</span>
                      </div>
                      <div className="payment-qris-box__image-wrap">
                        <img
                          src={instructions.qrisImageUrl}
                          alt={`Kode QRIS ${instructions.merchantName || 'Pride Studio'}`}
                          className="payment-qris-box__image"
                        />
                      </div>
                      <div className="payment-qris-box__actions">
                        <a
                          className="btn btn--sm"
                          href={instructions.qrisImageUrl}
                          download={`qris-pride-${order.id}.png`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Unduh gambar QRIS
                        </a>
                        <button
                          type="button"
                          className="btn btn--sm"
                          onClick={() => copyText('amount', order.amount)}
                        >
                          {copiedField === 'amount' ? 'Nominal tersalin ✓' : `Salin nominal (${formatPackagePrice(order.amount)})`}
                        </button>
                      </div>
                      <dl className="payment-instructions">
                        <div><dt>Nominal tepat</dt><dd><strong>{formatPackagePrice(order.amount)}</strong></dd></div>
                        <div><dt>Batas pembayaran</dt><dd>{new Date(order.expiresAt).toLocaleString('id-ID')}</dd></div>
                      </dl>
                    </div>
                  ) : (
                    <dl className="payment-instructions">
                      <div><dt>Metode</dt><dd>{METHOD_LABELS[instructions.method] || instructions.method} · {instructions.provider}</dd></div>
                      <div>
                        <dt>Nomor tujuan</dt>
                        <dd className="payment-copy-row">
                          <strong>{instructions.accountNumber}</strong>
                          <button
                            type="button"
                            className="text-link"
                            onClick={() => copyText('account', instructions.accountNumber)}
                          >
                            {copiedField === 'account' ? 'Tersalin ✓' : 'Salin'}
                          </button>
                        </dd>
                      </div>
                      <div><dt>Atas nama</dt><dd>{instructions.accountHolder}</dd></div>
                      <div>
                        <dt>Nominal tepat</dt>
                        <dd className="payment-copy-row">
                          <strong>{formatPackagePrice(order.amount)}</strong>
                          <button
                            type="button"
                            className="text-link"
                            onClick={() => copyText('amount', order.amount)}
                          >
                            {copiedField === 'amount' ? 'Tersalin ✓' : 'Salin'}
                          </button>
                        </dd>
                      </div>
                      <div><dt>Batas pembayaran</dt><dd>{new Date(order.expiresAt).toLocaleString('id-ID')}</dd></div>
                    </dl>
                  )}
                </>
              )}

              {order.status === 'pending' && (
                <>
                  <form className="transfer-report-form" onSubmit={reportTransfer}>
                    <h3 className="display">Sudah melakukan pembayaran?</h3>
                    <div className="field">
                      <label htmlFor="transfer-amount">Jumlah yang dibayar (rupiah)</label>
                      <input
                        id="transfer-amount"
                        className="input"
                        type="number"
                        min="1"
                        step="1"
                        value={transferAmount}
                        onChange={(event) => setTransferAmount(event.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="sender-name">Nama pengirim / pemilik akun</label>
                      <input id="sender-name" className="input" value={senderName} onChange={(event) => setSenderName(event.target.value)} required />
                    </div>
                    <div className="field">
                      <label htmlFor="transfer-reference">Nomor referensi / RRN transaksi</label>
                      <input
                        id="transfer-reference"
                        className="input"
                        placeholder="Contoh: nomor referensi mutasi atau RRN QRIS"
                        value={reference}
                        onChange={(event) => setReference(event.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="transfer-date">Waktu pembayaran</label>
                      <input id="transfer-date" className="input" type="datetime-local" value={transferDate} onChange={(event) => setTransferDate(event.target.value)} required />
                    </div>
                    <div className="field">
                      <label htmlFor="transfer-proof">Unggah foto/screenshot bukti bayar (opsional)</label>
                      <input
                        id="transfer-proof"
                        className="input"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleProofUpload}
                      />
                      {proofImageUrl && (
                        <div className="proof-preview">
                          <img src={proofImageUrl} alt="Pratinjau bukti bayar" />
                          <button type="button" className="text-link" onClick={() => setProofImageUrl('')}>
                            Hapus gambar
                          </button>
                        </div>
                      )}
                    </div>
                    <button className="btn btn--primary btn--block" type="submit" disabled={busy}>
                      {busy ? 'Mengirim konfirmasi…' : 'Kirim konfirmasi pembayaran'}
                    </button>
                  </form>
                  <p className="payment-policy">
                    Pastikan nominal pembayaran sesuai hingga digit terakhir. Jika jumlah kurang atau lebih, admin akan menghubungi Anda dan mencatat penyesuaian/refund.
                  </p>
                  <button
                    type="button"
                    className="btn btn--sm"
                    style={{ marginTop: 12 }}
                    disabled={busy}
                    onClick={cancelCurrentOrder}
                  >
                    Batalkan &amp; pilih metode lain
                  </button>
                </>
              )}

              {order.status === 'review' && (
                <p className="payment-policy">Admin sedang memverifikasi mutasi pembayaran Anda. Paket akan aktif otomatis begitu disetujui; halaman ini memperbarui status setiap 15 detik.</p>
              )}
              {['underpaid', 'overpaid'].includes(order.status) && (
                <p className="payment-policy">
                  Nominal yang dilaporkan tidak sesuai tagihan. Paket belum aktif; admin akan memeriksa dan mengurus tindak lanjut atau refund.
                </p>
              )}
              {order.status === 'paid' && (
                <div className="success-note" role="status">
                  <strong>Paket {displayedPlan.name} sudah aktif.</strong>
                  <p>Admin telah menyetujui pembayaran Anda. Anda dapat langsung membuka dashboard dan mulai membuat undangan.</p>
                  <Link className="btn btn--primary btn--block" to="/dashboard">Buka dashboard</Link>
                </div>
              )}
              {order.status === 'refunded' && (
                <p className="payment-policy">
                  Refund tercatat: {formatPackagePrice(order.refundAmount || 0)}; biaya admin: {formatPackagePrice(order.adminFee || 0)}.
                  {order.reviewNote ? ` Catatan: ${order.reviewNote}` : ''}
                </p>
              )}
              {order.status === 'expired' && (
                <p className="payment-policy">Pesanan kedaluwarsa. Kembali ke halaman paket untuk membuat pesanan baru.</p>
              )}
              {order.status === 'cancelled' && (
                <div className="payment-policy">
                  <p>Pesanan ini telah dibatalkan. Silakan buat pesanan baru untuk melanjutkan pembayaran.</p>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    style={{ marginTop: 10 }}
                    onClick={() => {
                      setOrder(null);
                      setInstructions(null);
                      const next = new URLSearchParams(params);
                      next.delete('order');
                      setParams(next, { replace: true });
                    }}
                  >
                    Pilih metode pembayaran baru
                  </button>
                </div>
              )}
              {order.status === 'rejected' && (
                <p className="payment-policy">Pembayaran belum dapat diverifikasi. Catatan admin: {order.reviewNote || 'Silakan hubungi bantuan Pride.'}</p>
              )}
            </div>
          )}

          {error && <p className="error-text" role="alert">{error}</p>}
        </div>

        <aside className="checkout-summary">
          <div className="eyebrow">RINGKASAN PESANAN</div>
          <h2 className="display">Paket {displayedPlan.name}</h2>
          <p>Website undangan digital Pride</p>
          <div className="summary-divider" />
          <div className="summary-total">
            <span>Total pembayaran</span>
            <strong>{formatPackagePrice(order?.amount ?? displayedPlan.price)}</strong>
          </div>
          <Link to="/paket" className="text-link">← Ubah paket</Link>
          <div className="summary-secure">
            Pembayaran diverifikasi langsung oleh admin Pride sebelum paket diaktifkan.
          </div>
        </aside>
      </section>
    </Layout>
  );
}
