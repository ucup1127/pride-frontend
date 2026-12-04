import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Button from '../components/Button';
import Layout from '../components/Layout';
import { resetPassword } from '../services/api';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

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
          <p>Gunakan kata sandi yang kuat dan belum pernah dipakai sebelumnya.</p>
        </div>

        <div className="auth-login__card">
          {done ? (
            <div className="success-note" role="status">
              <strong>Kata sandi berhasil diperbarui.</strong>
              <p>Silakan masuk menggunakan kata sandi baru kamu.</p>
              <Link className="btn btn--primary btn--block" to="/masuk">Masuk sekarang</Link>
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
              <Button type="submit" variant="primary" block disabled={busy}>
                {busy ? 'Menyimpan…' : 'Simpan kata sandi baru'}
              </Button>
            </form>
          )}

          {error && <p className="error-text" role="alert">{error}</p>}

          <p className="auth-login__help">
            <Link to="/lupa-sandi">Minta tautan baru</Link> · <Link to="/masuk">Masuk</Link>
          </p>
        </div>
      </section>
    </Layout>
  );
}
