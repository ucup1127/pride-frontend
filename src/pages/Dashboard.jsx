import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/Button';
import DashboardShell from '../components/DashboardShell';
import { useToast } from '../components/Feedback';
import { TemplateCover } from '../components/TemplateCard';
import { findTemplate } from '../data/templates';
import { useAuth } from '../auth';
import { changePassword, listGuests, listUndangan, listWishes } from '../services/api';

export default function Dashboard({ packageAccess }) {
  const { session, requestSignOut } = useAuth();
  const toast = useToast();
  const [invitation, setInvitation] = useState(null);
  const [guests, setGuests] = useState([]);
  const [wishes, setWishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwNotice, setPwNotice] = useState('');
  const accountName =
    session?.user?.name ||
    session?.user?.email?.split('@')[0] ||
    session?.email?.split('@')[0] ||
    session?.phone ||
    'teman';

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const invitations = await listUndangan({ summary: true });
        const currentInvitation = invitations[0] || null;
        if (!active) return;
        setInvitation(currentInvitation);

        if (currentInvitation) {
          const guestListPromise = listGuests(currentInvitation.id);
          const wishListPromise = currentInvitation.status === 'published'
            ? listWishes(currentInvitation.id)
            : Promise.resolve([]);
          const [guestList, wishList] = await Promise.all([guestListPromise, wishListPromise]);
          if (!active) return;
          setGuests(guestList);
          setWishes(wishList);
        }
      } catch (loadError) {
        if (active) setError(loadError.message || 'Data dashboard gagal dimuat.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(
    () => [
      { label: 'Total tamu', value: guests.length },
      { label: 'Sudah merespons', value: guests.filter((guest) => guest.status !== 'pending').length },
      { label: 'Konfirmasi hadir', value: guests.filter((guest) => guest.status === 'hadir').length },
      { label: 'Ucapan masuk', value: wishes.length },
    ],
    [guests, wishes],
  );

  const template = findTemplate(invitation?.templateId || 'aurelia');
  const planName = packageAccess?.package?.name || 'Paket aktif';
  const hadirCount = guests.filter((guest) => guest.status === 'hadir').length;
  const pendingCount = guests.filter((guest) => guest.status === 'pending').length;
  const otherCount = Math.max(0, guests.length - hadirCount - pendingCount);
  const publicUrl = invitation?.status === 'published' && invitation?.slug
    ? `${window.location.origin}/u/${invitation.slug}`
    : '';

  const handleCopyPublicLink = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast.success('Tautan undangan berhasil disalin.');
    } catch {
      toast.error('Gagal menyalin tautan.');
    }
  };

  const onChangePassword = async (event) => {
    event.preventDefault();
    setPwError('');
    setPwNotice('');
    if (pwForm.newPassword.length < 6) {
      setPwError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    setPwBusy(true);
    try {
      await changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwNotice('Kata sandi akun berhasil diperbarui.');
      toast.success('Kata sandi akun berhasil diperbarui.');
    } catch (err) {
      const msg = err.message || 'Gagal mengganti kata sandi.';
      setPwError(msg);
      toast.error(msg);
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <DashboardShell activeMenu="ringkasan" planName={planName}>
      <header id="ringkasan" className="dash__top">
        <div>
          <div className="eyebrow">RUANG KERJA PRIDE · {planName}</div>
          <h1 className="display">Halo, {accountName}.</h1>
          <p>Kelola undangan, tamu, dan ucapan dalam satu tempat.</p>
        </div>
        <div className="dash__top-actions">
          <Button to="/katalog" variant="primary">
            Buat undangan <span aria-hidden="true">→</span>
          </Button>
          <button
            type="button"
            className="btn btn--sm"
            onClick={requestSignOut}
          >
            Keluar
          </button>
        </div>
      </header>

      {error && <div className="dash__message dash__message--error" role="alert">{error}</div>}

      <section className="dash__stats" aria-label="Ringkasan statistik">
        {stats.map((stat, index) => (
          <article key={stat.label} className="dash__stat">
            <span className="dash__stat-number">{String(index + 1).padStart(2, '0')}</span>
            <span className="dash__stat-label">{stat.label}</span>
            <strong>{loading ? '—' : stat.value}</strong>
          </article>
        ))}
      </section>

      <div className="dash__content">
        <div className="dash__left">
          <section id="undanganmu" className="dash__panel dash__invitation">
            <div className="dash__panel-head">
              <div>
                <div className="eyebrow">DESAIN PILIHAN</div>
                <h2 className="display">Undanganmu</h2>
              </div>
              <span
                className={`dash__status-pill${
                  invitation?.status === 'published' ? ' is-published' : ''
                }`}
              >
                {invitation
                  ? invitation.status === 'published'
                    ? 'Terbit · Publik'
                    : 'Draft'
                  : 'Belum dibuat'}
              </span>
            </div>

            <div className="dash__inv-showcase">
              {template && <TemplateCover template={template} height={206} />}
              <div className="dash__inv-meta">
                <div className="dash__template-info">
                  <strong>{invitation?.judul || template?.name || 'Pilih desain undangan'}</strong>
                  <span>
                    Template {template?.name || 'Aurelia'} · {template?.category || 'Undangan Digital'}
                  </span>
                </div>

                {publicUrl ? (
                  <div className="dash__link-box">
                    <code>/u/{invitation.slug}</code>
                    <button type="button" className="btn btn--sm" onClick={handleCopyPublicLink}>
                      Salin tautan
                    </button>
                  </div>
                ) : (
                  <p className="dash__inv-hint">
                    {invitation
                      ? 'Publikasikan dari editor agar tamu bisa membuka tautan undanganmu.'
                      : 'Pilih template dari katalog lalu sesuaikan detail acara di editor.'}
                  </p>
                )}

                <div className="dash__template-actions">
                  <Button
                    to={
                      invitation?.status === 'published' && invitation?.slug
                        ? `/u/${invitation.slug}`
                        : `/undangan?template=${template?.id || 'aurelia'}`
                    }
                    size="sm"
                    block
                  >
                    Pratinjau
                  </Button>
                  <Button
                    to={
                      invitation
                        ? `/editor?id=${encodeURIComponent(invitation.id)}&template=${encodeURIComponent(invitation.templateId || template?.id || 'aurelia')}`
                        : '/editor'
                    }
                    variant="primary"
                    size="sm"
                    block
                  >
                    Edit undangan
                  </Button>
                </div>
              </div>
            </div>
          </section>

          <section id="daftar-tamu" className="dash__panel dash__guest-summary">
            <div className="dash__panel-head">
              <div>
                <div className="eyebrow">KEHADIRAN</div>
                <h2 className="display">Daftar tamu</h2>
              </div>
              {invitation && (
                <Button to="/dashboard/tamu" variant="primary" size="sm">
                  Kelola tamu <span aria-hidden="true">→</span>
                </Button>
              )}
            </div>
            <p>
              {loading
                ? 'Memuat data tamu…'
                : `${guests.length} tamu tercatat${invitation ? ` untuk ${invitation.judul || 'undanganmu'}` : ''}.`}
            </p>
            {invitation ? (
              <div className="dash__guest-pills">
                <div>
                  <span>Hadir</span>
                  <strong>{loading ? '—' : hadirCount}</strong>
                </div>
                <div>
                  <span>Belum merespons</span>
                  <strong>{loading ? '—' : pendingCount}</strong>
                </div>
                <div>
                  <span>Tidak hadir / ragu</span>
                  <strong>{loading ? '—' : otherCount}</strong>
                </div>
              </div>
            ) : (
              <div className="dash__empty">
                <h3>Belum ada undangan</h3>
                <p>Buat undangan terlebih dahulu untuk mulai mengelola daftar tamu.</p>
                <Button to="/katalog" variant="primary" size="sm">Pilih desain undangan</Button>
              </div>
            )}
          </section>
        </div>

        <div className="dash__right">
          <section id="ucapan-rsvp" className="dash__panel dash__wishes">
            <div className="dash__panel-head">
              <div>
                <div className="eyebrow">DARI PARA TAMU</div>
                <h2 className="display">Ucapan terbaru</h2>
              </div>
              {invitation && (
                <Link
                  to={
                    invitation.status === 'published' && invitation.slug
                      ? `/u/${invitation.slug}`
                      : `/undangan?template=${template?.id || 'aurelia'}`
                  }
                  className="dash__text-link"
                >
                  Lihat undangan <span aria-hidden="true">→</span>
                </Link>
              )}
            </div>
            {wishes.length > 0 ? (
              <ul className="dash__wish-list">
                {wishes.slice(0, 4).map((wish) => (
                  <li key={wish.id} className="dash__wish-card">
                    <div className="dash__wish-top">
                      <strong>{wish.nama || wish.name}</strong>
                      <span>
                        {wish.kehadiran === 'tidak_hadir'
                          ? 'Tidak hadir'
                          : wish.kehadiran === 'ragu'
                            ? 'Ragu'
                            : 'Hadir'}
                      </span>
                    </div>
                    <p>{wish.ucapan || wish.message}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dash__wishes-empty">
                {loading ? 'Memuat ucapan…' : 'Ucapan dan doa dari tamu akan tampil rapi di sini.'}
              </p>
            )}
          </section>

          <section id="keamanan-akun" className="dash__panel">
            <div className="eyebrow">KEAMANAN AKUN</div>
            <h2 className="display">Ubah kata sandi</h2>
            <form onSubmit={onChangePassword} className="dash__pw-form">
              <label className="field">
                Kata sandi saat ini
                <input
                  className="input"
                  type="password"
                  autoComplete="current-password"
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                  required
                />
              </label>
              <div className="dash__pw-grid">
                <label className="field">
                  Kata sandi baru
                  <input
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    value={pwForm.newPassword}
                    onChange={(e) => setPwForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                    required
                  />
                </label>
                <label className="field">
                  Ulangi kata sandi baru
                  <input
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    value={pwForm.confirmPassword}
                    onChange={(e) => setPwForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                    required
                  />
                </label>
              </div>
              {pwError && <p className="error-text" role="alert">{pwError}</p>}
              {pwNotice && <p className="dash__message" role="status">{pwNotice}</p>}
              <Button type="submit" variant="primary" size="sm" disabled={pwBusy}>
                {pwBusy ? 'Menyimpan…' : 'Simpan kata sandi baru'}
              </Button>
            </form>
          </section>
        </div>
      </div>
    </DashboardShell>
  );
}
