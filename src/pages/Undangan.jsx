import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { findTemplate } from '../data/templates';
import {
  getGuestBySlug,
  listWishes,
  submitGuestRsvpBySlug,
  submitRsvp,
} from '../services/api';

const FALLBACK_MUSIC_URL = 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3';

function useCountdown(target) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, target.getTime() - now);
  const pad = (n) => String(n).padStart(2, '0');
  return [
    { label: 'Hari', value: pad(Math.floor(diff / 86400000)) },
    { label: 'Jam', value: pad(Math.floor((diff / 3600000) % 24)) },
    { label: 'Menit', value: pad(Math.floor((diff / 60000) % 60)) },
    { label: 'Detik', value: pad(Math.floor((diff / 1000) % 60)) },
  ];
}

function mapAttendanceToBackend(value) {
  if (value === 'Tidak hadir') return 'tidak_hadir';
  if (value === 'Ragu') return 'ragu';
  return 'hadir';
}

function formatAttendanceLabel(value) {
  if (value === 'tidak_hadir' || value === 'Tidak hadir') return 'Tidak hadir';
  if (value === 'ragu' || value === 'Ragu') return 'Ragu';
  return 'Hadir';
}

const Placeholder = ({ children, className = '', src }) => (
  <div className={`inv-photo ${className}`}>
    {src && (
      <img
        className="inv-photo__image"
        src={src}
        alt=""
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        onError={(event) => {
          event.currentTarget.style.display = 'none';
        }}
      />
    )}
    {children}
  </div>
);

export default function Undangan() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const previewTemplate = findTemplate(params.get('template'));

  const [loadingPublic, setLoadingPublic] = useState(Boolean(slug));
  const [publicError, setPublicError] = useState('');
  const [invitation, setInvitation] = useState(null);
  const [guestRecord, setGuestRecord] = useState(null);

  useEffect(() => {
    if (!slug) {
      setLoadingPublic(false);
      setPublicError('');
      setInvitation(null);
      setGuestRecord(null);
      return undefined;
    }

    let active = true;
    setLoadingPublic(true);
    setPublicError('');

    getGuestBySlug(slug)
      .then((res) => {
        if (!active) return;
        if (!res?.undangan) {
          setPublicError('Undangan tidak ditemukan.');
          return;
        }
        setInvitation(res.undangan);
        setGuestRecord(res.id ? res : null);
        if (res.nama && res.nama !== 'Tamu Undangan') {
          setForm((prev) => ({ ...prev, name: res.nama }));
        }
        return listWishes(res.undangan.id);
      })
      .then((wishList) => {
        if (active && Array.isArray(wishList)) {
          setWishes(wishList);
        }
      })
      .catch((err) => {
        if (active) setPublicError(err.message || 'Undangan tidak dapat dimuat.');
      })
      .finally(() => {
        if (active) setLoadingPublic(false);
      });

    return () => { active = false; };
  }, [slug]);

  const template = invitation
    ? findTemplate(invitation.templateId || invitation.template?.id)
    : previewTemplate;

  const localDraft = (() => {
    if (slug) return {};
    try {
      return JSON.parse(localStorage.getItem(`pride-draft-${template.id}`)) || {};
    } catch {
      return {};
    }
  })();

  const draft = invitation?.data && typeof invitation.data === 'object'
    ? invitation.data
    : localDraft;

  const plan = invitation?.plan || 'premium';
  const guestName = guestRecord?.nama || params.get('to') || 'Tamu Undangan';

  const titleText = draft.title || invitation?.judul || template.names;
  const [first, second] = titleText.includes('&')
    ? titleText.split('&').map((s) => s.trim())
    : [titleText, null];

  const eventDate = draft.eventIso ? new Date(draft.eventIso) : new Date('2026-12-12T08:00:00+07:00');
  const countdown = useCountdown(Number.isNaN(eventDate.getTime()) ? new Date('2026-12-12T08:00:00+07:00') : eventDate);

  const coverPhoto = draft.photos?.cover || template.img;
  const bridePhoto = draft.photos?.bride || '';
  const groomPhoto = draft.photos?.groom || '';
  const galleryPhotos = draft.photos?.gallery || [];

  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [copied, setCopied] = useState(false);

  const [wishes, setWishes] = useState([]);
  const [form, setForm] = useState({
    name: guestName === 'Tamu Undangan' ? '' : guestName,
    attendance: 'Hadir',
    message: '',
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleOpenInvitation = () => {
    if (draft.musicEnabled !== false && audioRef.current) {
      audioRef.current.play().then(() => setPlaying(true)).catch(() => {});
    }
  };

  const toggleMusic = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play().then(() => setPlaying(true)).catch(() => {});
    }
  };

  const handleCopyBank = () => {
    if (!draft.bankAccount) return;
    navigator.clipboard?.writeText(draft.bankAccount);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Nama wajib diisi.');
      return;
    }
    setError('');
    setSending(true);
    try {
      if (!invitation?.id) {
        // Mode pratinjau contoh (/undangan?template=...) tidak menembak backend tanpa undanganId
        setWishes((list) => [
          {
            id: `preview-${Date.now()}`,
            nama: form.name.trim(),
            kehadiran: mapAttendanceToBackend(form.attendance),
            ucapan: form.message.trim() || 'Konfirmasi kehadiran dikirim (mode pratinjau).',
          },
          ...list,
        ]);
        setForm((f) => ({ ...f, message: '' }));
        setSent(true);
        return;
      }

      const kehadiran = mapAttendanceToBackend(form.attendance);
      const ucapan = form.message.trim();

      if (guestRecord?.slug) {
        await submitGuestRsvpBySlug({
          slug: guestRecord.slug,
          kehadiran,
          jumlah: guestRecord.jumlah || 1,
          ...(ucapan ? { ucapan } : {}),
        });
      } else {
        await submitRsvp({
          undanganId: invitation.id,
          nama: form.name.trim(),
          kehadiran,
          jumlah: 1,
          ...(ucapan ? { ucapan } : {}),
        });
      }

      const updatedWishes = await listWishes(invitation.id);
      if (Array.isArray(updatedWishes)) {
        setWishes(updatedWishes);
      }
      setForm((f) => ({ ...f, message: '' }));
      setSent(true);
    } catch (err) {
      setError(err.message || 'Gagal mengirim RSVP & ucapan.');
    } finally {
      setSending(false);
    }
  };

  if (loadingPublic) {
    return (
      <div className="inv-stage" style={{ display: 'grid', placeItems: 'center', minHeight: '70vh' }}>
        <p role="status">Memuat undangan…</p>
      </div>
    );
  }

  if (publicError) {
    return (
      <div className="inv-stage" style={{ display: 'grid', placeItems: 'center', minHeight: '70vh', textAlign: 'center' }}>
        <div className="inv-card" style={{ maxWidth: 460 }}>
          <h1 className="display">Undangan belum tersedia</h1>
          <p>{publicError}</p>
          <Link to="/" className="btn btn--primary btn--sm" style={{ marginTop: 14 }}>
            Kembali ke beranda Pride
          </Link>
        </div>
      </div>
    );
  }

  const design = template.design || 'editorial';
  const themeBg = draft.color || template.bg;
  const hasBankGift = Boolean(draft.bankAccount && draft.bankName);

  return (
    <div className="inv-stage">
      <Link to={slug ? '/' : `/editor?template=${template.id}`} className="inv-back">
        {slug ? '← Pride Digital Invitation' : '← Kembali ke Editor'}
      </Link>

      {draft.musicEnabled !== false && (
        <>
          <audio
            ref={audioRef}
            loop
            src={draft.musicUrl || FALLBACK_MUSIC_URL}
          />
          <button
            type="button"
            onClick={toggleMusic}
            style={{
              position: 'fixed',
              bottom: '20px',
              right: '20px',
              zIndex: 50,
              borderRadius: '999px',
              padding: '10px 16px',
              background: '#111827',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.2)',
              cursor: 'pointer',
              fontSize: '13px',
            }}
          >
            {playing ? '⏸ Jeda Musik' : '♫ Putar Musik'}
          </button>
        </>
      )}

      <div className={`inv inv--${design}`}>
        <section
          className={`inv-cover inv-cover--${design}`}
          style={{
            '--invitation-bg': themeBg,
            '--invitation-fg': '#ffffff',
            backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.55), rgba(15, 23, 42, 0.85)), url(${coverPhoto})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            color: '#ffffff',
          }}
        >
          <div className="inv-eyebrow" style={{ color: '#f8fafc' }}>{template.event}</div>
          <Placeholder className="inv-photo--cover" src={coverPhoto} />
          <div className="inv-names">
            {first}
            {second && (
              <>
                <br />
                <em>&amp;</em>
                <br />
                {second}
              </>
            )}
          </div>
          <div className="inv-date">{draft.date || template.date}</div>
          <div className="inv-to">
            <span>Kepada Yth. Bapak/Ibu/Saudara/i</span>
            <strong>{guestName}</strong>
          </div>
          <a href="#acara" className="inv-open" onClick={handleOpenInvitation}>
            BUKA UNDANGAN
          </a>
        </section>

        <section className="inv-quote">
          <p>{draft.quote || draft.message || '“Dengan penuh kebahagiaan, kami mengundang Anda untuk hadir dan berbagi doa restu di hari istimewa kami.”'}</p>
          <div className="inv-rule" />
        </section>

        <section className="inv-couple">
          <div className="inv-eyebrow">MEMPELAI / TUAN RUMAH</div>
          <div className="inv-person">
            <Placeholder className="inv-photo--arch" src={bridePhoto} />
            <h2 className="display">{draft.brideName || first || 'Nadia Putri'}</h2>
            <p>{draft.brideParents || 'Putri dari Bapak Hendra & Ibu Sari'}</p>
          </div>
          {second && (
            <>
              <div className="inv-amp">&amp;</div>
              <div className="inv-person">
                <Placeholder className="inv-photo--arch" src={groomPhoto} />
                <h2 className="display">{draft.groomName || second || 'Raka Pratama'}</h2>
                <p>{draft.groomParents || 'Putra dari Bapak Ahmad & Ibu Dewi'}</p>
              </div>
            </>
          )}
        </section>

        <section id="acara" className="inv-event">
          <div className="inv-eyebrow">SAVE THE DATE</div>
          <div className="inv-countdown" role="timer" aria-label="Hitung mundur menuju acara">
            {countdown.map((c) => (
              <div key={c.label}>
                <strong>{c.value}</strong>
                <span>{c.label}</span>
              </div>
            ))}
          </div>
          <div className="inv-card">
            <h3 className="display">Rangkaian Utama</h3>
            <p>{draft.date || template.date}</p>
            <p>Pukul {draft.akadTime || '08.00 - 10.00 WIB'}</p>
          </div>
          <div className="inv-card">
            <h3 className="display">Resepsi / Ramah Tamah</h3>
            <p>{draft.date || template.date}</p>
            <p>Pukul {draft.resepsiTime || '11.00 - 14.00 WIB'}</p>
            <p>{draft.location || 'Gedung Grand Ballroom, Jakarta'}</p>
          </div>
          <a
            className="btn btn--sm"
            href={draft.mapsUrl || `https://maps.google.com/?q=${encodeURIComponent(draft.location || 'Jakarta')}`}
            target="_blank"
            rel="noreferrer"
          >
            Buka Google Maps
          </a>
        </section>

        <section className="inv-gallery">
          <div className="inv-eyebrow">GALERI MOMEN</div>
          <div className="inv-gallery__grid">
            {galleryPhotos.length > 0 ? (
              galleryPhotos.map((src, i) => (
                <div key={i} style={{ overflow: 'hidden', borderRadius: '12px' }}>
                  <img src={src} alt={`Galeri ${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
              ))
            ) : (
              <>
                <div style={{ backgroundImage: `url(${coverPhoto})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
                <div style={{ backgroundImage: `url(${template.img})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
              </>
            )}
          </div>
        </section>

        {hasBankGift && (
          <section className="inv-event" style={{ paddingTop: 0 }}>
            <div className="inv-eyebrow">LOVE GIFT · AMPLOP DIGITAL</div>
            <div className="inv-card">
              <h3 className="display">{draft.bankName}</h3>
              <p style={{ fontSize: '1.15rem', fontWeight: 'bold', letterSpacing: '1px', margin: '0.5rem 0' }}>
                {draft.bankAccount}
              </p>
              <p>a.n. {draft.bankHolder || first || 'Tuan Rumah'}</p>
              <button type="button" className="btn btn--sm" style={{ marginTop: '0.75rem' }} onClick={handleCopyBank}>
                {copied ? '✓ Nomor Rekening Tersalin' : 'Salin Nomor Rekening'}
              </button>
            </div>
          </section>
        )}

        {plan !== 'basic' && (
          <section className="inv-rsvp">
            <div className="inv-eyebrow">RSVP &amp; UCAPAN DOA</div>
            <form onSubmit={onSubmit} noValidate>
              <div className="field">
                <label htmlFor="rsvp-nama">Nama Tamu</label>
                <input id="rsvp-nama" name="name" className="input" value={form.name} onChange={onChange} />
              </div>
              <div className="field">
                <label htmlFor="rsvp-hadir">Konfirmasi Kehadiran</label>
                <select id="rsvp-hadir" name="attendance" className="input" value={form.attendance} onChange={onChange}>
                  <option>Hadir</option>
                  <option>Tidak hadir</option>
                  <option>Ragu</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="rsvp-ucapan">Ucapan &amp; Doa</label>
                <textarea
                  id="rsvp-ucapan"
                  name="message"
                  rows="3"
                  className="input"
                  placeholder="Tulis ucapan dan doa terbaik"
                  value={form.message}
                  onChange={onChange}
                />
              </div>
              {error && <p className="error-text" role="alert">{error}</p>}
              {sent && !error && (
                <p className="hint" role="status">
                  {invitation?.id
                    ? 'Terima kasih, konfirmasi & ucapanmu sudah tersimpan.'
                    : 'Simulasi pratinjau: konfirmasi tampil di bawah (tidak tersimpan ke server).'}
                </p>
              )}
              <button type="submit" className="btn btn--primary btn--block" disabled={sending}>
                {sending ? 'Mengirim…' : 'KIRIM UCAPAN'}
              </button>
            </form>

            <ul className="inv-wishes">
              {wishes.map((w) => (
                <li key={w.id}>
                  <strong>{w.nama || w.name} ({formatAttendanceLabel(w.kehadiran || w.attendance)})</strong>
                  <span>{w.ucapan || w.message}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="inv-footer">
          <div className="display">{titleText}</div>
          <p>Terima kasih atas doa restu dan kehadiran Anda.</p>
          <small>MADE WITH PRIDE</small>
        </footer>
      </div>
    </div>
  );
}
