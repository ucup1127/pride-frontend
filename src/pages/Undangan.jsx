import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { findTemplate } from '../data/templates';
import { getDesignProfile, getInvitationCopy } from '../data/invitationThemes';
import { resolveMusicTrack } from '../data/music';
import OliveRoyalInvitation from '../components/OliveRoyalInvitation';
import {
  getGuestBySlug,
  listWishes,
  submitGuestRsvpBySlug,
  submitRsvp,
} from '../services/api';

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

function OrnamentSvg({ type, className = 'inv-ornament' }) {
  if (type === 'leaf') {
    return (
      <svg className={className} width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M12 36C12 22 22 12 36 12C36 26 26 36 12 36Z" stroke="currentColor" strokeWidth="1.4" />
        <path d="M12 36C20 28 28 20 36 12" stroke="currentColor" strokeWidth="1.2" />
        <path d="M22 26C19 20 14 16 10 15" stroke="currentColor" strokeWidth="1.1" />
      </svg>
    );
  }
  if (type === 'arch') {
    return (
      <svg className={className} width="46" height="32" viewBox="0 0 48 34" fill="none" aria-hidden="true">
        <path d="M8 32V18C8 9.16 15.16 2 24 2C32.84 2 40 9.16 40 18V32" stroke="currentColor" strokeWidth="1.4" />
        <path d="M14 32V19C14 13.48 18.48 9 24 9C29.52 9 34 13.48 34 19V32" stroke="currentColor" strokeWidth="1.1" opacity="0.65" />
      </svg>
    );
  }
  if (type === 'crest') {
    return (
      <svg className={className} width="52" height="28" viewBox="0 0 56 30" fill="none" aria-hidden="true">
        <path d="M6 15H20L28 5L36 15H50" stroke="currentColor" strokeWidth="1.3" />
        <circle cx="28" cy="17" r="4" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    );
  }
  if (type === 'diamond') {
    return (
      <svg className={className} width="42" height="22" viewBox="0 0 44 22" fill="none" aria-hidden="true">
        <path d="M2 11H16L22 3L28 11L22 19L16 11M28 11H42" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    );
  }
  if (type === 'petal') {
    return (
      <svg className={className} width="44" height="24" viewBox="0 0 46 24" fill="none" aria-hidden="true">
        <path d="M23 20C23 20 12 13 12 7.5C12 4.5 14.5 2.5 17.2 2.5C19.5 2.5 21.6 3.9 23 6C24.4 3.9 26.5 2.5 28.8 2.5C31.5 2.5 34 4.5 34 7.5C34 13 23 20 23 20Z" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    );
  }
  return null;
}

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

  const copy = getInvitationCopy(template);
  const titleText = draft.title || invitation?.judul || template.names;
  const [first, second] = copy.isCouple && titleText.includes('&')
    ? titleText.split('&').map((s) => s.trim())
    : [titleText, null];

  const eventDate = draft.eventIso ? new Date(draft.eventIso) : new Date('2026-12-12T08:00:00+07:00');
  const countdown = useCountdown(Number.isNaN(eventDate.getTime()) ? new Date('2026-12-12T08:00:00+07:00') : eventDate);

  const coverPhoto = draft.photos?.cover || template.img;
  const bridePhoto = draft.photos?.bride || '';
  const groomPhoto = draft.photos?.groom || '';
  const galleryPhotos = draft.photos?.gallery || [];

  const audioRef = useRef(null);
  const invRootRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [opened, setOpened] = useState(false);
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

  useEffect(() => {
    const root = invRootRef.current;
    if (!root) return undefined;
    const targets = Array.from(root.querySelectorAll('.inv-reveal'));
    if (!targets.length) return undefined;

    if (typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' },
    );

    targets.forEach((el) => observer.observe(el));

    // Pengaman jika browser/viewport tidak memicu observer pada posisi scroll awal
    const fallbackTimer = setTimeout(() => {
      targets.forEach((el) => el.classList.add('is-visible'));
    }, 900);

    return () => {
      observer.disconnect();
      clearTimeout(fallbackTimer);
    };
  }, [invitation?.id, template.id]);

  const handleOpenInvitation = () => {
    setOpened(true);
    if (invRootRef.current) {
      invRootRef.current.querySelectorAll('.inv-reveal').forEach((el) => el.classList.add('is-visible'));
    }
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
  const profile = getDesignProfile(design);
  const themeBg = draft.color || template.bg;
  const hasBankGift = Boolean(draft.bankAccount && draft.bankName);
  const hasSecondPerson = copy.isCouple && Boolean(second || draft.groomName);
  const resolvedMusic = resolveMusicTrack({
    musicId: draft.musicId,
    musicUrl: draft.musicUrl,
    template,
  });

  if (design === 'olive-royal') {
    return (
      <OliveRoyalInvitation
        slug={slug}
        template={template}
        copy={copy}
        draft={draft}
        guestName={guestName}
        first={first}
        second={second}
        titleText={titleText}
        coverPhoto={coverPhoto}
        bridePhoto={bridePhoto}
        groomPhoto={groomPhoto}
        galleryPhotos={galleryPhotos}
        countdown={countdown}
        hasBankGift={hasBankGift}
        copied={copied}
        handleCopyBank={handleCopyBank}
        plan={plan}
        wishes={wishes}
        form={form}
        onChange={onChange}
        onSubmit={onSubmit}
        sending={sending}
        error={error}
        sent={sent}
        audioRef={audioRef}
        resolvedMusic={resolvedMusic}
        playing={playing}
        setPlaying={setPlaying}
        toggleMusic={toggleMusic}
        opened={opened}
        handleOpenInvitation={handleOpenInvitation}
        formatAttendanceLabel={formatAttendanceLabel}
      />
    );
  }

  const coverHeadline = (
    <>
      <span className="inv-seal-badge">{profile.badge}</span>
      <div className="inv-eyebrow">{template.event}</div>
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
        {opened ? 'LIHAT ACARA ↓' : 'BUKA UNDANGAN'}
      </a>
    </>
  );

  const galleryItems = galleryPhotos.length > 0 ? (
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
  );

  return (
    <div className={`inv-stage inv-stage--${design}`}>
      <Link to={slug ? '/' : `/editor?template=${template.id}`} className="inv-back">
        {slug ? '← Pride Digital Invitation' : '← Kembali ke Editor'}
      </Link>

      {draft.musicEnabled !== false && (
        <>
          <audio
            ref={audioRef}
            key={resolvedMusic.url}
            loop
            preload="metadata"
            src={resolvedMusic.url}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
          />
          <button
            type="button"
            className="inv-music-btn"
            onClick={toggleMusic}
            title={`Putar musik: ${resolvedMusic.name}`}
            aria-label={playing ? `Jeda musik ${resolvedMusic.name}` : `Putar musik ${resolvedMusic.name}`}
          >
            {playing ? '⏸ Jeda Musik' : '♫ Putar Musik'}
          </button>
        </>
      )}

      <div ref={invRootRef} className={`inv inv--${design}${opened ? ' inv--opened' : ''}`}>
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
          {(design === 'romantic' || design === 'playful') && (
            <div className="inv-particles" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((idx) => (
                <span key={idx} className={design === 'romantic' ? 'inv-particle' : 'inv-confetti-dot'} />
              ))}
            </div>
          )}

          {(design === 'botanical' || design === 'classic') && (
            <>
              <OrnamentSvg type={profile.ornament} className="inv-ornament inv-ornament--corner inv-ornament--tl" />
              <OrnamentSvg type={profile.ornament} className="inv-ornament inv-ornament--corner inv-ornament--br" />
            </>
          )}

          {design === 'editorial' ? (
            <>
              <div className="inv-cover__copy">{coverHeadline}</div>
              <Placeholder className="inv-photo--cover" src={coverPhoto} />
            </>
          ) : design === 'modern' ? (
            <div className="inv-cover__glass">{coverHeadline}</div>
          ) : design === 'film' ? (
            <>
              <div className="inv-eyebrow" style={{ color: '#f8fafc' }}>{template.event}</div>
              <div className="inv-polaroid-frame">
                <Placeholder className="inv-photo--cover" src={coverPhoto} />
                <div className="inv-polaroid-caption">
                  <span>PRIDE 35MM · SHOT 01</span>
                  <span>{draft.date || template.date}</span>
                </div>
              </div>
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
              <div className="inv-to">
                <span>Kepada Yth. Bapak/Ibu/Saudara/i</span>
                <strong>{guestName}</strong>
              </div>
              <a href="#acara" className="inv-open" onClick={handleOpenInvitation}>
                {opened ? 'LIHAT ACARA ↓' : 'BUKA UNDANGAN'}
              </a>
            </>
          ) : (
            <>
              <OrnamentSvg type={profile.ornament} />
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
                {opened ? 'LIHAT ACARA ↓' : 'BUKA UNDANGAN'}
              </a>
            </>
          )}
        </section>

        <section className="inv-quote inv-reveal">
          {design === 'minimal' && <span className="inv-section-num">01 · KUTIPAN</span>}
          <OrnamentSvg type={profile.ornament} />
          <p>{draft.quote || draft.message || copy.defaultQuote}</p>
          <div className="inv-rule" />
        </section>

        <section
          className="inv-couple inv-reveal"
          style={hasSecondPerson ? undefined : { gridTemplateColumns: 'minmax(0, 1fr)' }}
        >
          {design === 'minimal' && <span className="inv-section-num" style={{ justifySelf: 'center' }}>02 · PROFIL</span>}
          <div className="inv-eyebrow">{copy.coupleHeading}</div>
          <div className="inv-person">
            <Placeholder className="inv-photo--arch" src={bridePhoto || coverPhoto} />
            <h2 className="display">{draft.brideName || first || template.names}</h2>
            <p>{draft.brideParents || copy.defaultParent1}</p>
          </div>
          {hasSecondPerson && (
            <>
              <div className="inv-amp">&amp;</div>
              <div className="inv-person">
                <Placeholder className="inv-photo--arch" src={groomPhoto || template.img} />
                <h2 className="display">{draft.groomName || second}</h2>
                <p>{draft.groomParents || copy.defaultParent2 || copy.defaultParent1}</p>
              </div>
            </>
          )}
        </section>

        <section id="acara" className="inv-event inv-reveal">
          {design === 'minimal' && <span className="inv-section-num">03 · WAKTU &amp; LOKASI</span>}
          <div className="inv-eyebrow">SAVE THE DATE</div>
          <div className="inv-countdown" role="timer" aria-label="Hitung mundur menuju acara">
            {countdown.map((c) => (
              <div key={c.label}>
                <strong>{c.value}</strong>
                <span>{c.label}</span>
              </div>
            ))}
          </div>
          <div className="inv-event-cards">
            <div className="inv-card">
              <h3 className="display">{copy.event1Title}</h3>
              <p>{draft.date || template.date}</p>
              <p>Pukul {draft.akadTime || '08.00 - 10.00 WIB'}</p>
            </div>
            <div className="inv-card">
              <h3 className="display">{copy.event2Title}</h3>
              <p>{draft.date || template.date}</p>
              <p>Pukul {draft.resepsiTime || '11.00 - 14.00 WIB'}</p>
              <p>{draft.location || 'Gedung Grand Ballroom, Jakarta'}</p>
            </div>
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

        <section className="inv-gallery inv-reveal">
          {design === 'minimal' && <span className="inv-section-num">04 · GALERI</span>}
          <div className="inv-eyebrow">GALERI MOMEN</div>
          {design === 'film' ? (
            <div className="inv-gallery__strip">
              <div className="inv-gallery__grid">{galleryItems}</div>
            </div>
          ) : (
            <div className="inv-gallery__grid">{galleryItems}</div>
          )}
        </section>

        {hasBankGift && (
          <section className="inv-event" style={{ paddingTop: 0 }}>
            <div className="inv-eyebrow">{copy.giftHeading}</div>
            <div className="inv-card">
              <h3 className="display">{draft.bankName}</h3>
              <p style={{ fontSize: '1.15rem', fontWeight: 'bold', letterSpacing: '1px', margin: '0.5rem 0' }}>
                {draft.bankAccount}
              </p>
              <p>a.n. {draft.bankHolder || first || copy.coupleHeading}</p>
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
