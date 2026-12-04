import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Button from '../components/Button';
import Layout from '../components/Layout';
import { resetPassword, verifyResetToken } from '../services/api';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [checking, setChecking] = useState(Boolean(token));
  const [tokenValid, setTokenValid] = useState(false);
  const [accountEmail, setAccountEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setChecking(false);
      setTokenValid(false);
      setError('Token reset tidak ditemukan. Ajukan permintaan reset kata sandi terlebih dahulu.');
      return undefined;
    }

    let active = true;
    setChecking(true);
    setError('');
    verifyResetToken(token)
      .then((res) => {
        if (!active) return;
        setTokenValid(true);
        setAccountEmail(res?.email || '');
      })
      .catch((err) => {
        if (!active) return;
        setTokenValid(false);
        setError(err.message || 'Tautan reset kata sandi tidak valid atau sudah kedaluwarsa.');
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => { active = false; };
  }, [token]);

  const onSubmit = async (event) => {
    event.preventDefault();
    if (!token) {
      setError('Token reset tidak ditemukan. Ajukan permintaan reset kata sandi ulang.');
      return;
    }
    if (password.length < 6) {
      setError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (password !== confirm) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setError('');
    setBusy(true);
    try {
      await resetPassword({ token, password });
      setDone(true);
    } catch (err) {
      setError(err.message || 'Gagal mengatur ulang kata sandi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <section className="container auth-login">
        <div className="auth-login__intro">
          <div className="eyebrow">KEAMANAN AKUN</div>
          <h1 className="display">Buat kata sandi baru.</h1>
          <p>
            {accountEmail
              ? `Atur ulang kata sandi untuk akun ${accountEmail}.`
              : 'Gunakan kata sandi yang kuat dan belum pernah dipakai sebelumnya.'}
          </p>
        </div>

        <div className="auth-login__card">
          {checking ? (
            <p role="status">Memeriksa keabsahan tautan reset…</p>
          ) : done ? (
            <div className="success-note" role="status">
              <strong>Kata sandi berhasil diperbarui.</strong>
              <p>Silakan masuk menggunakan kata sandi baru kamu.</p>
              <Link className="btn btn--primary btn--block" to="/masuk">Masuk sekarang</Link>
            </div>
          ) : !tokenValid ? (
            <div className="stack gap-14">
              {error && <p className="error-text" role="alert">{error}</p>}
              <Link className="btn btn--primary btn--block" to="/lupa-sandi">
                Minta tautan reset baru
              </Link>
            </div>
          ) : (
            <form className="auth-login__form" onSubmit={onSubmit}>
              <div className="field">
                <label htmlFor="reset-password">Kata sandi baru</label>
                <input
                  id="reset-password"
                  className="input"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="reset-confirm">Ulangi kata sandi baru</label>
                <input
                  id="reset-confirm"
                  className="input"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                />
              </div>
              {error && <p className="error-text" role="alert">{error}</p>}
              <Button type="submit" variant="primary" block disabled={busy}>
                {busy ? 'Menyimpan…' : 'Simpan kata sandi baru'}
              </Button>
            </form>
          )}

          <p className="auth-login__help">
            <Link to="/lupa-sandi">Minta tautan baru</Link> · <Link to="/masuk">Masuk</Link>
          </p>
        </div>
      </section>
    </Layout>
  );
}
