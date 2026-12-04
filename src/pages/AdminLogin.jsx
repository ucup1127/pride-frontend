import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { adminLogin, getAdminAuthConfig, getAdminToken } from '../services/api';

export default function AdminLogin() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { adminSession, signInAdmin } = useAuth();

  const destination = location.state?.from?.startsWith('/admin') && location.state.from !== '/admin/login'
    ? location.state.from
    : '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [securityCode, setSecurityCode] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [requiresSecurityCode, setRequiresSecurityCode] = useState(false);
  const [requiresTotp, setRequiresTotp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const expired = params.get('expired') === '1';

  useEffect(() => {
    if (getAdminToken() && adminSession?.user?.role === 'admin') {
      navigate(destination, { replace: true });
    }
  }, [adminSession, destination, navigate]);

  useEffect(() => {
    let active = true;
    getAdminAuthConfig()
      .then((cfg) => {
        if (active) setRequiresSecurityCode(Boolean(cfg?.requiresSecurityCode));
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await adminLogin({
        email: email.trim(),
        password,
        securityCode: securityCode.trim(),
        totpCode: totpCode.trim(),
      });

      if (result?.requiresTotp) {
        setRequiresTotp(true);
        setBusy(false);
        return;
      }

      signInAdmin(result);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || 'Autentikasi admin gagal.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-auth-page">
      <div className="adm-auth-card">
        <div className="adm-auth-brand">
          <span className="adm-brand-dot" aria-hidden="true">P</span>
          <div>
            <strong>Pride Owner Console</strong>
            <span>Portal Keamanan Administrator</span>
          </div>
        </div>

        <div className="adm-auth-head">
          <h1>{requiresTotp ? 'Verifikasi 2FA' : 'Masuk ke Ruang Pemilik'}</h1>
          <p>
            {requiresTotp
              ? 'Masukkan 6 digit kode OTP dari aplikasi Authenticator (Google Authenticator / Authy) Anda.'
              : 'Sesi admin terisolasi, berbatas waktu, dan dilindungi penguncian otomatis.'}
          </p>
        </div>

        {expired && !error && (
          <div className="adm-auth-notice" role="status">
            Sesi admin berakhir karena tidak ada aktivitas selama 30 menit. Silakan masuk ulang.
          </div>
        )}

        <form className="adm-auth-form" onSubmit={handleSubmit}>
          {!requiresTotp ? (
            <>
              <label className="adm-field">
                <span>Email Administrator</span>
                <input
                  type="email"
                  autoComplete="username"
                  placeholder="admin@bypride.studio"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>

              <label className="adm-field">
                <span>Kata Sandi</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </label>

              {requiresSecurityCode && (
                <label className="adm-field">
                  <span>Kode Keamanan Pemilik</span>
                  <input
                    type="password"
                    autoComplete="off"
                    placeholder="Kode keamanan tambahan server"
                    value={securityCode}
                    onChange={(e) => setSecurityCode(e.target.value)}
                    required
                  />
                </label>
              )}
            </>
          ) : (
            <label className="adm-field">
              <span>Kode Authenticator (6 digit)</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoFocus
                placeholder="000000"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
              />
            </label>
          )}

          {error && <p className="adm-auth-error" role="alert">{error}</p>}

          <button type="submit" className="adm-btn-dark adm-btn-full" disabled={busy}>
            {busy
              ? 'Memverifikasi…'
              : requiresTotp
                ? 'Verifikasi & Buka Console'
                : 'Masuk sebagai Pemilik'}
          </button>

          {requiresTotp && (
            <button
              type="button"
              className="adm-btn-ghost adm-btn-full"
              onClick={() => {
                setRequiresTotp(false);
                setTotpCode('');
                setError('');
              }}
            >
              ← Kembali ubah kredensial
            </button>
          )}
        </form>

        <div className="adm-auth-security-badges">
          <span>• Terisolasi dari akun tamu</span>
          <span>• Lockout 5x gagal</span>
          <span>• Audit log aktif</span>
        </div>

        <div className="adm-auth-footer">
          <Link to="/lupa-sandi">Lupa kata sandi?</Link>
          <span>·</span>
          <Link to="/">Kembali ke beranda Pride</Link>
        </div>
      </div>
    </div>
  );
}
