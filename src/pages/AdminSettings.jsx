import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { useAuth } from '../auth';
import AdminShell from '../components/AdminShell';
import { ConfirmDialog, useToast } from '../components/Feedback';
import {
  disableAdmin2FA,
  enableAdmin2FA,
  getAdminPaymentSettings,
  getAdminSummary,
  setupAdmin2FA,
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
  const navigate = useNavigate();
  const { adminSession, updateAdminUser, signOutAdmin } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState(EMPTY_FORM);
  const [pendingReviews, setPendingReviews] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // 2FA TOTP state
  const totpEnabled = Boolean(adminSession?.user?.totpEnabled);
  const [totpSetup, setTotpSetup] = useState(null); // { secret, qrDataUrl }
  const [totpCode, setTotpCode] = useState('');
  const [disableForm, setDisableForm] = useState({ password: '', totpCode: '' });
  const [securityBusy, setSecurityBusy] = useState(false);

  const loadSettings = useCallback(async ({ forceSummary = false } = {}) => {
    setLoading(true);
    setError('');
    try {
      const [settings, summary] = await Promise.all([
        getAdminPaymentSettings(),
        getAdminSummary({ force: forceSummary }),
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
      setPendingReviews(summary.pendingReviews || 0);
    } catch (err) {
      setError(err.message || 'Pengaturan gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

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

  const handleSubmitPayment = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await updateAdminPaymentSettings(form);
      const okMsg = 'Pengaturan rekening bank & QRIS berhasil disimpan dan aktif di Checkout.';
      setNotice(okMsg);
      toast.success(okMsg);
    } catch (err) {
      const errMsg = err.message || 'Pengaturan pembayaran gagal disimpan.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleStart2FA = async () => {
    setSecurityBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await setupAdmin2FA();
      const qrDataUrl = await QRCode.toDataURL(res.otpAuthUri, { width: 220, margin: 1 });
      setTotpSetup({ secret: res.secret, qrDataUrl });
      setTotpCode('');
      toast.info('Scan QR Code menggunakan aplikasi Authenticator.');
    } catch (err) {
      const errMsg = err.message || 'Gagal menyiapkan 2FA Authenticator.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleEnable2FA = async (event) => {
    event.preventDefault();
    setSecurityBusy(true);
    setError('');
    setNotice('');
    try {
      await enableAdmin2FA(totpCode.trim());
      updateAdminUser({ totpEnabled: true });
      setTotpSetup(null);
      setTotpCode('');
      const okMsg = '2FA Authenticator berhasil diaktifkan!';
      setNotice(okMsg);
      toast.success(okMsg);
    } catch (err) {
      const errMsg = err.message || 'Gagal mengaktifkan 2FA.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleDisable2FA = async (event) => {
    event.preventDefault();
    setSecurityBusy(true);
    setError('');
    setNotice('');
    try {
      await disableAdmin2FA(disableForm);
      updateAdminUser({ totpEnabled: false });
      setDisableForm({ password: '', totpCode: '' });
      const okMsg = '2FA Authenticator dinonaktifkan.';
      setNotice(okMsg);
      toast.info(okMsg);
    } catch (err) {
      const errMsg = err.message || 'Gagal menonaktifkan 2FA.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleRevokeAllSessions = async () => {
    setSecurityBusy(true);
    try {
      await signOutAdmin({ revokeServer: true });
      toast.info('Semua sesi admin telah dicabut.');
      navigate('/admin/login', { replace: true });
    } finally {
      setSecurityBusy(false);
      setConfirmRevokeAll(false);
    }
  };

  return (
    <AdminShell
      pendingReviews={pendingReviews}
      onRefresh={() => loadSettings({ forceSummary: true })}
      refreshing={loading}
    >
      <div className="adm-greeting">
        <div>
          <h1>Pengaturan Rekening, QRIS &amp; Keamanan</h1>
          <p>Atur rekening pembayaran resmi Anda dan proteksi 2FA Authenticator untuk console pemilik.</p>
        </div>
      </div>

      {error && <div className="adm-alert adm-alert--error" role="alert">{error}</div>}
      {notice && <div className="adm-alert adm-alert--ok" role="status">{notice}</div>}

      {loading ? (
        <div className="adm-card"><p className="adm-empty-inline">Memuat pengaturan…</p></div>
      ) : (
        <div className="adm-settings-layout">
          <form className="adm-card adm-settings-form" onSubmit={handleSubmitPayment}>
            <div className="adm-settings-block">
              <label className="adm-switch">
                <input
                  type="checkbox"
                  checked={form.bankEnabled}
                  onChange={(e) => setForm((f) => ({ ...f, bankEnabled: e.target.checked }))}
                />
                <span>
                  <strong>Aktifkan Transfer Bank</strong>
                  <small>Tampilkan nomor rekening bank milik Anda di halaman Checkout.</small>
                </span>
              </label>

              <div className="adm-inline-grid-2">
                <label className="adm-field">
                  <span>Nama Bank</span>
                  <input
                    placeholder="BCA, Mandiri, BRI, BNI, SeaBank"
                    value={form.bankName}
                    onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))}
                    required={form.bankEnabled}
                  />
                </label>
                <label className="adm-field">
                  <span>Nomor Rekening</span>
                  <input
                    placeholder="Masukkan nomor rekening asli"
                    value={form.bankAccountNumber}
                    onChange={(e) => setForm((f) => ({ ...f, bankAccountNumber: e.target.value }))}
                    required={form.bankEnabled}
                  />
                </label>
              </div>
              <label className="adm-field">
                <span>Atas Nama Pemilik Rekening</span>
                <input
                  placeholder="Nama sesuai buku tabungan"
                  value={form.bankAccountHolder}
                  onChange={(e) => setForm((f) => ({ ...f, bankAccountHolder: e.target.value }))}
                  required={form.bankEnabled}
                />
              </label>
            </div>

            <div className="adm-settings-block">
              <label className="adm-switch">
                <input
                  type="checkbox"
                  checked={form.qrisEnabled}
                  onChange={(e) => setForm((f) => ({ ...f, qrisEnabled: e.target.checked }))}
                />
                <span>
                  <strong>Aktifkan QRIS</strong>
                  <small>Unggah gambar QRIS merchant/bank Anda agar langsung bisa di-scan pembeli.</small>
                </span>
              </label>

              <div className="adm-inline-grid-2">
                <label className="adm-field">
                  <span>Nama Merchant QRIS</span>
                  <input
                    placeholder="Pride Studio"
                    value={form.qrisMerchantName}
                    onChange={(e) => setForm((f) => ({ ...f, qrisMerchantName: e.target.value }))}
                  />
                </label>
                <label className="adm-field">
                  <span>Unggah Gambar QRIS (PNG/JPG/WEBP, maks 1,5 MB)</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleQrisFileUpload}
                  />
                </label>
              </div>
              <label className="adm-field">
                <span>Atau URL Gambar QRIS</span>
                <input
                  placeholder="https://... atau data:image/..."
                  value={form.qrisImageUrl}
                  onChange={(e) => setForm((f) => ({ ...f, qrisImageUrl: e.target.value }))}
                  required={form.qrisEnabled}
                />
              </label>
            </div>

            <div className="adm-settings-block">
              <label className="adm-switch">
                <input
                  type="checkbox"
                  checked={form.ewalletEnabled}
                  onChange={(e) => setForm((f) => ({ ...f, ewalletEnabled: e.target.checked }))}
                />
                <span>
                  <strong>Aktifkan E-Wallet (Opsional)</strong>
                  <small>DANA, GoPay, OVO, atau ShopeePay.</small>
                </span>
              </label>

              {form.ewalletEnabled && (
                <div className="adm-inline-grid-2">
                  <label className="adm-field">
                    <span>Nama E-Wallet</span>
                    <input
                      placeholder="DANA / GoPay"
                      value={form.ewalletName}
                      onChange={(e) => setForm((f) => ({ ...f, ewalletName: e.target.value }))}
                      required={form.ewalletEnabled}
                    />
                  </label>
                  <label className="adm-field">
                    <span>Nomor E-Wallet</span>
                    <input
                      placeholder="08xxxxxxxxxx"
                      value={form.ewalletNumber}
                      onChange={(e) => setForm((f) => ({ ...f, ewalletNumber: e.target.value }))}
                      required={form.ewalletEnabled}
                    />
                  </label>
                  <label className="adm-field">
                    <span>Atas Nama</span>
                    <input
                      value={form.ewalletAccountHolder}
                      onChange={(e) => setForm((f) => ({ ...f, ewalletAccountHolder: e.target.value }))}
                      required={form.ewalletEnabled}
                    />
                  </label>
                </div>
              )}
            </div>

            <button type="submit" className="adm-btn-dark" disabled={saving}>
              {saving ? 'Menyimpan…' : 'Simpan Pengaturan Pembayaran'}
            </button>
          </form>

          <div className="adm-settings-side">
            <article className="adm-card">
              <div className="adm-card-head">
                <div>
                  <h3>Pratinjau Checkout</h3>
                  <p>Tampilan yang dilihat pelanggan</p>
                </div>
              </div>

              {form.bankEnabled && (
                <div className="adm-preview-box">
                  <div><span>Bank</span><strong>{form.bankName || '—'}</strong></div>
                  <div><span>No. Rekening</span><strong>{form.bankAccountNumber || '—'}</strong></div>
                  <div><span>Atas Nama</span><strong>{form.bankAccountHolder || '—'}</strong></div>
                </div>
              )}

              {form.qrisEnabled && (
                <div className="adm-qris-preview">
                  <strong>{form.qrisLabel || 'QRIS'} · {form.qrisMerchantName || 'Pride Studio'}</strong>
                  {form.qrisImageUrl ? (
                    <img src={form.qrisImageUrl} alt="Pratinjau QRIS" />
                  ) : (
                    <p className="adm-empty-inline">Belum ada gambar QRIS dipilih.</p>
                  )}
                </div>
              )}

              {!form.bankEnabled && !form.qrisEnabled && !form.ewalletEnabled && (
                <p className="adm-empty-inline">Aktifkan minimal satu metode pembayaran.</p>
              )}
            </article>

            {/* 2FA & Security Console */}
            <article id="keamanan-2fa" className="adm-card">
              <div className="adm-card-head">
                <div>
                  <h3>Keamanan Admin &amp; 2FA</h3>
                  <p>Proteksi login 2 langkah dengan aplikasi Authenticator</p>
                </div>
                <span className={`adm-status-dot ${totpEnabled ? 'adm-status-dot--paid' : 'adm-status-dot--pending'}`}>
                  <i />
                  {totpEnabled ? '2FA Aktif' : 'Belum Aktif'}
                </span>
              </div>

              {!totpEnabled && !totpSetup && (
                <div className="adm-stack">
                  <p className="adm-security-note">
                    Aktifkan TOTP 2FA (Google Authenticator / Authy) agar pencuri kata sandi tetap tidak bisa masuk ke ruang pemilik.
                  </p>
                  <button
                    type="button"
                    className="adm-btn-coral"
                    disabled={securityBusy}
                    onClick={handleStart2FA}
                  >
                    {securityBusy ? 'Menyiapkan…' : 'Aktifkan 2FA Authenticator'}
                  </button>
                </div>
              )}

              {!totpEnabled && totpSetup && (
                <form className="adm-stack" onSubmit={handleEnable2FA}>
                  <div className="adm-qris-preview">
                    <img src={totpSetup.qrDataUrl} alt="QR Code 2FA Authenticator" />
                    <small>Atau masukkan kunci manual:</small>
                    <code>{totpSetup.secret}</code>
                  </div>
                  <label className="adm-field">
                    <span>Masukkan kode 6 digit dari aplikasi</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      placeholder="000000"
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      required
                    />
                  </label>
                  <div className="adm-row-actions">
                    <button type="submit" className="adm-btn-dark" disabled={securityBusy}>
                      {securityBusy ? 'Memverifikasi…' : 'Verifikasi & Aktifkan'}
                    </button>
                    <button type="button" className="adm-btn-ghost" onClick={() => setTotpSetup(null)}>
                      Batal
                    </button>
                  </div>
                </form>
              )}

              {totpEnabled && (
                <form className="adm-stack" onSubmit={handleDisable2FA}>
                  <p className="adm-security-note">
                    2FA aktif. Masukkan kata sandi dan kode 6 digit bila ingin menonaktifkannya.
                  </p>
                  <label className="adm-field">
                    <span>Kata sandi saat ini</span>
                    <input
                      type="password"
                      value={disableForm.password}
                      onChange={(e) => setDisableForm((p) => ({ ...p, password: e.target.value }))}
                      required
                    />
                  </label>
                  <label className="adm-field">
                    <span>Kode 6 digit Authenticator</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={disableForm.totpCode}
                      onChange={(e) => setDisableForm((p) => ({ ...p, totpCode: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                      required
                    />
                  </label>
                  <button type="submit" className="adm-btn-ghost" disabled={securityBusy}>
                    {securityBusy ? 'Memproses…' : 'Nonaktifkan 2FA'}
                  </button>
                </form>
              )}

              <div className="adm-session-revoke">
                <button
                  type="button"
                  className="adm-btn-ghost adm-btn-full"
                  disabled={securityBusy}
                  onClick={() => setConfirmRevokeAll(true)}
                >
                  Cabut Semua Sesi Admin &amp; Keluar
                </button>
              </div>
            </article>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmRevokeAll}
        eyebrow="KEAMANAN SESI"
        title="Cabut semua sesi admin?"
        description="Seluruh sesi login administrator di semua perangkat akan diakhiri dan kamu harus login ulang."
        confirmLabel="Ya, cabut & keluar"
        cancelLabel="Batal"
        danger
        busy={securityBusy}
        onCancel={() => setConfirmRevokeAll(false)}
        onConfirm={handleRevokeAllSessions}
      />
    </AdminShell>
  );
}
