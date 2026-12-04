import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/Button';
import Layout from '../components/Layout';
import { forgotPassword } from '../services/api';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const onSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(err.message || 'Permintaan reset kata sandi gagal diproses.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <section className="container auth-login">
        <div className="auth-login__intro">
          <div className="eyebrow">KEAMANAN AKUN</div>
          <h1 className="display">Lupa kata sandi?</h1>
          <p>Masukkan email akun Pride kamu. Kami akan mengirimkan tautan aman untuk mengatur ulang kata sandi secara mandiri.</p>
        </div>

        <div className="auth-login__card">
          <div className="auth-login__heading">
            <h2 className="display">Reset kata sandi</h2>
            <p>Tautan reset berlaku selama 30 menit dan hanya bisa dipakai satu kali.</p>
          </div>

          {sent ? (
            <div className="success-note" role="status">
              <strong>Permintaan diterima.</strong>
              <p>Jika email terdaftar di Pride, tautan untuk mengatur ulang kata sandi telah dikirim ke kotak masuk atau folder spam email Anda.</p>
              <Link className="btn btn--primary btn--block" to="/masuk">Kembali ke halaman masuk</Link>
            </div>
          ) : (
            <form className="auth-login__form" onSubmit={onSubmit}>
              <div className="field">
                <label htmlFor="forgot-email">Email terdaftar</label>
                <input
                  id="forgot-email"
                  className="input"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" variant="primary" block disabled={busy}>
                {busy ? 'Mengirim…' : 'Kirim tautan reset'}
              </Button>
            </form>
          )}

          {error && <p className="error-text" role="alert">{error}</p>}

          <p className="auth-login__help">
            Ingat kata sandi? <Link to="/masuk">Masuk</Link> · <Link to="/bantuan">Butuh bantuan?</Link>
          </p>
        </div>
      </section>
    </Layout>
  );
}
