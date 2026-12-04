import { useCallback, useEffect, useState } from 'react';
import AdminNav, { AdminAccessDenied } from '../components/AdminNav';
import Layout from '../components/Layout';
import { useAuth } from '../auth';
import {
  getAdminPaymentSettings,
  getAdminSummary,
  updateAdminPaymentSettings,
} from '../services/api';

const EMPTY_FORM = {
  bankEnabled: true,
  bankName: '',
  bankAccountNumber: '',
  bankAccountHolder: '',
  qrisEnabled: false,
  qrisLabel: 'QRIS',
  qrisMerchantName: '',
  qrisImageUrl: '',
  ewalletEnabled: false,
  ewalletName: '',
  ewalletNumber: '',
  ewalletAccountHolder: '',
};

export default function AdminSettings() {
  const { session } = useAuth();
  const isAdmin = session?.user?.role === 'admin';
  const [form, setForm] = useState(EMPTY_FORM);
  const [pendingReviews, setPendingReviews] = useState(0);
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(isAdmin);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [settings, summary] = await Promise.all([
        getAdminPaymentSettings(),
        getAdminSummary(),
      ]);
      setForm({
        bankEnabled: Boolean(settings.bankEnabled),
        bankName: settings.bankName || '',
        bankAccountNumber: settings.bankAccountNumber === '0000000000' ? '' : (settings.bankAccountNumber || ''),
        bankAccountHolder: settings.bankAccountHolder || '',
        qrisEnabled: Boolean(settings.qrisEnabled),
        qrisLabel: settings.qrisLabel || 'QRIS',
        qrisMerchantName: settings.qrisMerchantName || '',
        qrisImageUrl: settings.qrisImageUrl || '',
        ewalletEnabled: Boolean(settings.ewalletEnabled),
        ewalletName: settings.ewalletName || '',
        ewalletNumber: settings.ewalletNumber || '',
        ewalletAccountHolder: settings.ewalletAccountHolder || '',
      });
      setSource(settings.source || '');
      setPendingReviews(summary.pendingReviews || 0);
    } catch (err) {
      setError(err.message || 'Pengaturan pembayaran gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) loadSettings();
  }, [isAdmin, loadSettings]);

  const handleQrisFileUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp|svg\+xml)$/i.test(file.type)) {
      setError('Format gambar QRIS harus PNG, JPG, WEBP, atau SVG.');
      return;
    }
    if (file.size > 1_500_000) {
      setError('Ukuran file gambar QRIS maksimal 1,5 MB.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, qrisImageUrl: reader.result, qrisEnabled: true }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const saved = await updateAdminPaymentSettings(form);
      setSource(saved.source || 'database');
      setNotice('Pengaturan rekening bank & QRIS berhasil disimpan dan langsung aktif di halaman Checkout.');
    } catch (err) {
      setError(err.message || 'Pengaturan gagal disimpan.');
    } finally {
      setSaving(false);
    }
  };

  if (!isAdmin) return <AdminAccessDenied />;

  return (
    <Layout>
      <section className="container admin-dashboard">
        <AdminNav pendingReviews={pendingReviews} />

        <header className="admin-dashboard__header">
          <div>
            <div className="eyebrow">AREA ADMIN · PENGATURAN PRODUCTION</div>
            <h1 className="display">Rekening bank &amp; QRIS.</h1>
            <p>
              Atur rekening bank pribadi/bisnis dan gambar QRIS yang langsung tampil di halaman checkout pelanggan.
              {source === 'database' ? ' (Tersimpan di database)' : ''}
            </p>
          </div>
        </header>

        {error && <p className="error-text" role="alert">{error}</p>}
        {notice && <p className="admin-payments__notice" role="status">{notice}</p>}

        {loading ? (
          <p className="admin-dashboard__empty" role="status">Memuat pengaturan…</p>
        ) : (
          <div className="admin-settings-grid">
            <form className="admin-dashboard__orders admin-settings-form" onSubmit={handleSubmit}>
              <div className="admin-settings-section">
                <label className="admin-switch">
                  <input
                    type="checkbox"
                    checked={form.bankEnabled}
                    onChange={(e) => setForm((f) => ({ ...f, bankEnabled: e.target.checked }))}
                  />
                  <span><strong>Aktifkan Transfer Bank</strong><small>Tampilkan nomor rekening bank Anda di checkout.</small></span>
                </label>

                <div className="admin-settings-fields">
                  <label className="field">
                    Nama Bank
                    <input
                      className="input"
                      placeholder="Contoh: BCA, Mandiri, BRI, BNI, SeaBank"
                      value={form.bankName}
                      onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))}
                      required={form.bankEnabled}
                    />
                  </label>
                  <label className="field">
                    Nomor Rekening
                    <input
                      className="input"
                      placeholder="Masukkan nomor rekening asli Anda"
                      value={form.bankAccountNumber}
                      onChange={(e) => setForm((f) => ({ ...f, bankAccountNumber: e.target.value }))}
                      required={form.bankEnabled}
                    />
                  </label>
                  <label className="field">
                    Atas Nama Pemilik Rekening
                    <input
                      className="input"
                      placeholder="Nama sesuai buku tabungan"
                      value={form.bankAccountHolder}
                      onChange={(e) => setForm((f) => ({ ...f, bankAccountHolder: e.target.value }))}
                      required={form.bankEnabled}
                    />
                  </label>
                </div>
              </div>

              <div className="admin-settings-section">
                <label className="admin-switch">
                  <input
                    type="checkbox"
                    checked={form.qrisEnabled}
                    onChange={(e) => setForm((f) => ({ ...f, qrisEnabled: e.target.checked }))}
                  />
                  <span><strong>Aktifkan QRIS</strong><small>Unggah gambar QRIS merchant/bank Anda agar bisa langsung di-scan pembeli.</small></span>
                </label>

                <div className="admin-settings-fields">
                  <label className="field">
                    Nama Merchant QRIS
                    <input
                      className="input"
                      placeholder="Contoh: Pride Studio"
                      value={form.qrisMerchantName}
                      onChange={(e) => setForm((f) => ({ ...f, qrisMerchantName: e.target.value }))}
                    />
                  </label>
                  <label className="field">
                    Unggah Gambar QRIS (PNG/JPG/WEBP, maks 1,5 MB)
                    <input
                      className="input"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleQrisFileUpload}
                    />
                  </label>
                  <label className="field">
                    Atau URL Gambar QRIS
                    <input
                      className="input"
                      placeholder="https://... atau data:image/..."
                      value={form.qrisImageUrl}
                      onChange={(e) => setForm((f) => ({ ...f, qrisImageUrl: e.target.value }))}
                      required={form.qrisEnabled}
                    />
                  </label>
                </div>
              </div>

              <div className="admin-settings-section">
                <label className="admin-switch">
                  <input
                    type="checkbox"
                    checked={form.ewalletEnabled}
                    onChange={(e) => setForm((f) => ({ ...f, ewalletEnabled: e.target.checked }))}
                  />
                  <span><strong>Aktifkan E-Wallet (Opsional)</strong><small>Misalnya DANA, OVO, GoPay, atau ShopeePay.</small></span>
                </label>

                {form.ewalletEnabled && (
                  <div className="admin-settings-fields">
                    <label className="field">
                      Nama E-Wallet
                      <input
                        className="input"
                        placeholder="Contoh: DANA / GoPay"
                        value={form.ewalletName}
                        onChange={(e) => setForm((f) => ({ ...f, ewalletName: e.target.value }))}
                        required={form.ewalletEnabled}
                      />
                    </label>
                    <label className="field">
                      Nomor E-Wallet
                      <input
                        className="input"
                        placeholder="08xxxxxxxxxx"
                        value={form.ewalletNumber}
                        onChange={(e) => setForm((f) => ({ ...f, ewalletNumber: e.target.value }))}
                        required={form.ewalletEnabled}
                      />
                    </label>
                    <label className="field">
                      Atas Nama
                      <input
                        className="input"
                        value={form.ewalletAccountHolder}
                        onChange={(e) => setForm((f) => ({ ...f, ewalletAccountHolder: e.target.value }))}
                        required={form.ewalletEnabled}
                      />
                    </label>
                  </div>
                )}
              </div>

              <button type="submit" className="btn btn--primary" disabled={saving}>
                {saving ? 'Menyimpan pengaturan…' : 'Simpan pengaturan pembayaran'}
              </button>
            </form>

            <aside className="admin-dashboard__orders admin-settings-preview">
              <div className="eyebrow">PRATINJAU CHECKOUT</div>
              <h2 className="display">Tampilan di pembeli</h2>

              {form.bankEnabled && (
                <dl className="payment-instructions">
                  <div><dt>Metode</dt><dd>Transfer bank · {form.bankName || '—'}</dd></div>
                  <div><dt>Nomor rekening</dt><dd><strong>{form.bankAccountNumber || '—'}</strong></dd></div>
                  <div><dt>Atas nama</dt><dd>{form.bankAccountHolder || '—'}</dd></div>
                </dl>
              )}

              {form.qrisEnabled && (
                <div className="payment-qris-box" style={{ marginTop: 14 }}>
                  <div className="payment-qris-box__header">
                    <strong>{form.qrisLabel || 'QRIS'} · {form.qrisMerchantName || 'Pride Studio'}</strong>
                    <span>Pratinjau gambar QRIS</span>
                  </div>
                  {form.qrisImageUrl ? (
                    <div className="payment-qris-box__image-wrap">
                      <img src={form.qrisImageUrl} alt="Pratinjau QRIS" className="payment-qris-box__image" />
                    </div>
                  ) : (
                    <p className="admin-dashboard__empty">Belum ada gambar QRIS dipilih.</p>
                  )}
                </div>
              )}

              {!form.bankEnabled && !form.qrisEnabled && !form.ewalletEnabled && (
                <p className="admin-dashboard__empty">Aktifkan minimal satu metode pembayaran.</p>
              )}
            </aside>
          </div>
        )}
      </section>
    </Layout>
  );
}
