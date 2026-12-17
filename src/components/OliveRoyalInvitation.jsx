import { useState } from 'react';
import { Link } from 'react-router-dom';

function BotanicalLeafCorner({ className = '' }) {
  return (
    <svg
      className={`undgn-leaf ${className}`}
      viewBox="0 0 180 180"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M16 164C44 128 84 86 154 24"
        stroke="#7F6000"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.52"
      />
      <path
        d="M52 126C30 104 34 74 62 66C70 92 66 112 52 126Z"
        fill="#7F6000"
        fillOpacity="0.16"
        stroke="#7F6000"
        strokeOpacity="0.48"
        strokeWidth="1.4"
      />
      <path
        d="M84 96C66 68 74 38 104 36C106 64 98 84 84 96Z"
        fill="#8E9E6E"
        fillOpacity="0.22"
        stroke="#7F6000"
        strokeOpacity="0.45"
        strokeWidth="1.4"
      />
      <path
        d="M92 98C122 86 146 98 144 124C120 124 102 114 92 98Z"
        fill="#7F6000"
        fillOpacity="0.14"
        stroke="#7F6000"
        strokeOpacity="0.42"
        strokeWidth="1.4"
      />
      <path
        d="M120 62C146 52 164 62 164 84C144 84 130 74 120 62Z"
        fill="#9AA876"
        fillOpacity="0.24"
        stroke="#7F6000"
        strokeOpacity="0.4"
        strokeWidth="1.3"
      />
      <circle cx="42" cy="140" r="4" fill="#7F6000" fillOpacity="0.45" />
      <circle cx="136" cy="40" r="3.5" fill="#7F6000" fillOpacity="0.45" />
    </svg>
  );
}

function WaveDivider({ flip = false }) {
  return (
    <div className={`undgn-wave${flip ? ' is-flipped' : ''}`} aria-hidden="true">
      <svg viewBox="0 24 150 28" preserveAspectRatio="none">
        <defs>
          <path
            id="undgn-gentle-wave"
            d="M-160 44c30 0 58-18 88-18s 58 18 88 18 58-18 88-18 58 18 88 18 v44h-352z"
          />
        </defs>
        <g className="undgn-wave__parallax">
          <use href="#undgn-gentle-wave" x="48" y="0" fill="rgba(127, 96, 0, 0.24)" />
          <use href="#undgn-gentle-wave" x="48" y="3" fill="rgba(127, 96, 0, 0.36)" />
          <use href="#undgn-gentle-wave" x="48" y="5" fill="rgba(253, 251, 247, 0.72)" />
          <use href="#undgn-gentle-wave" x="48" y="7" fill="#fdfbf7" />
        </g>
      </svg>
    </div>
  );
}

function parseDateParts(rawDate) {
  const text = String(rawDate || '').trim();
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const dotMatch = text.match(/^(\d{1,2})\s*[·./-]\s*(\d{1,2})\s*[·./-]\s*(\d{4})$/);
  if (dotMatch) {
    const day = Number(dotMatch[1]);
    const monthIdx = Math.max(0, Math.min(11, Number(dotMatch[2]) - 1));
    const year = Number(dotMatch[3]);
    const d = new Date(year, monthIdx, day);
    const weekday = d.toLocaleDateString('id-ID', { weekday: 'long' });
    return {
      weekday: weekday.charAt(0).toUpperCase() + weekday.slice(1),
      dayNumber: String(day).padStart(2, '0'),
      monthYear: `${months[monthIdx]} ${year}`,
    };
  }
  return {
    weekday: 'Hari Spesial',
    dayNumber: '31',
    monthYear: text || 'Mei 2026',
  };
}

export default function OliveRoyalInvitation({
  slug,
  template,
  copy,
  draft,
  guestName,
  first,
  second,
  titleText,
  coverPhoto,
  bridePhoto,
  groomPhoto,
  galleryPhotos,
  countdown,
  hasBankGift,
  copied,
  handleCopyBank,
  plan,
  wishes,
  form,
  onChange,
  onSubmit,
  sending,
  error,
  sent,
  audioRef,
  resolvedMusic,
  playing,
  setPlaying,
  toggleMusic,
  opened,
  handleOpenInvitation,
  formatAttendanceLabel,
}) {
  const [activeNav, setActiveNav] = useState('undgn-home');
  const [giftVisible, setGiftVisible] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);

  const themeAccent = draft.color && draft.color !== template.bg ? draft.color : '#7F6000';
  const dateParts = parseDateParts(draft.date || template.date);
  const slides = galleryPhotos.length > 0
    ? galleryPhotos
    : [coverPhoto, template.img].filter(Boolean);
  const activeGallerySrc = slides[activeSlide] || slides[0] || coverPhoto;

  const navItems = [
    { id: 'undgn-home', label: 'Home', icon: '⌂' },
    { id: 'undgn-profile', label: copy.isCouple ? 'Mempelai' : 'Profil', icon: '♡' },
    { id: 'undgn-event', label: 'Acara', icon: '◷' },
    { id: 'undgn-galleries', label: 'Galeri', icon: '▣' },
    ...(plan !== 'basic' ? [{ id: 'undgn-comment', label: 'Ucapan', icon: '✉' }] : []),
  ];

  const jumpTo = (sectionId) => {
    setActiveNav(sectionId);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      className={`undgn-shell${opened ? ' is-opened' : ''}`}
      style={{ '--undgn-olive': themeAccent }}
    >
      {draft.musicEnabled !== false && (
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
      )}

      {/* Pre-open Cover Gate (identik nuansa modal awal undgn.id/tema-1) */}
      {!opened && (
        <div className="undgn-cover-modal" role="dialog" aria-modal="true" aria-label="Sampul undangan">
          <div
            className="undgn-cover-modal__blur"
            style={{ backgroundImage: `url(${coverPhoto})` }}
            aria-hidden="true"
          />
          <div
            className="undgn-cover-modal__card"
            style={{ backgroundImage: `url(${coverPhoto})` }}
          >
            <div className="undgn-cover-modal__gradient">
              <span className="undgn-cover-modal__eyebrow">Undangan</span>
              <h1 className="undgn-cover-modal__names">
                {first}
                {second ? ` & ${second}` : ''}
              </h1>
              <button
                type="button"
                className="undgn-open-pill"
                onClick={handleOpenInvitation}
              >
                <span aria-hidden="true">✉</span> Buka Undangan
              </button>
              <div className="undgn-cover-modal__guest">
                <span>Kepada Yth. Bapak/Ibu/Saudara/i</span>
                <strong>{guestName}</strong>
                <p>
                  Tanpa mengurangi rasa hormat, kami mengundang Anda untuk hadir di acara spesial kami.
                </p>
              </div>
              <Link
                to={slug ? '/' : `/editor?template=${template.id}`}
                className="undgn-cover-modal__back"
              >
                {slug ? '← Pride Digital Invitation' : '← Kembali ke Editor'}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Left Sticky Split Panel */}
      <aside className="undgn-side-left" aria-hidden="true">
        <div
          className="undgn-side-left__bg"
          style={{ backgroundImage: `url(${coverPhoto})` }}
        />
        <div className="undgn-side-left__overlay">
          <span>{template.event}</span>
          <h2>
            {first}
            {second ? ` & ${second}` : ''}
          </h2>
          <small>{draft.date || template.date}</small>
        </div>
      </aside>

      {/* Right Scrollable Column (Full width on mobile) */}
      <main className="undgn-side-right">
        <div className="undgn-topbar">
          <Link to={slug ? '/' : `/editor?template=${template.id}`}>
            {slug ? '← Pride Digital Invitation' : '← Kembali ke Editor'}
          </Link>
        </div>

        {/* 1. Hero Section */}
        <section id="undgn-home" className="undgn-sec undgn-hero">
          <BotanicalLeafCorner className="undgn-leaf--tr" />
          <BotanicalLeafCorner className="undgn-leaf--bl" />

          <div className="undgn-hero__eyebrow">{template.event}</div>
          <div className="undgn-circle-frame undgn-circle-frame--lg">
            <img src={coverPhoto} alt={titleText} />
          </div>
          <h1 className="undgn-display-names">
            {first}
            {second ? ` & ${second}` : ''}
          </h1>
          <div className="undgn-hero__date">{draft.date || template.date}</div>

          <button
            type="button"
            className="undgn-btn-solid"
            onClick={() => jumpTo('undgn-event')}
          >
            ◷ Save The Date
          </button>

          <div className="undgn-countdown-rings" role="timer" aria-label="Hitung mundur menuju acara">
            {countdown.map((c) => (
              <div key={c.label} className="undgn-ring">
                <strong>{c.value}</strong>
                <span>{c.label}</span>
              </div>
            ))}
          </div>

          <WaveDivider />
        </section>

        {/* 2. Opening & Quote */}
        <section id="undgn-opening" className="undgn-sec undgn-paper">
          <BotanicalLeafCorner className="undgn-leaf--tr" />
          <div className="undgn-arabic" lang="ar">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيم</div>
          <h2 className="undgn-heading">Assalamu&apos;alaikum Wr. Wb.</h2>
          <div className="undgn-underline" />
          <p className="undgn-body-text">
            {draft.quote || draft.message || copy.defaultQuote}
          </p>
        </section>

        {/* 3. Profile / Mempelai */}
        <section id="undgn-profile" className="undgn-sec undgn-paper">
          <h2 className="undgn-heading">
            {copy.isCouple ? 'Mempelai Pria & Wanita' : copy.coupleHeading}
          </h2>
          <div className="undgn-underline" />

          <div className="undgn-profile-stack">
            <article className="undgn-person">
              <div className="undgn-circle-frame">
                <img src={bridePhoto || coverPhoto} alt={draft.brideName || first || template.names} />
              </div>
              <h3>{draft.brideName || first || template.names}</h3>
              <p>{draft.brideParents || copy.defaultParent1}</p>
            </article>

            {copy.isCouple && (second || draft.groomName) && (
              <>
                <div className="undgn-amp">&amp;</div>
                <article className="undgn-person">
                  <div className="undgn-circle-frame">
                    <img src={groomPhoto || template.img} alt={draft.groomName || second} />
                  </div>
                  <h3>{draft.groomName || second}</h3>
                  <p>{draft.groomParents || copy.defaultParent2 || copy.defaultParent1}</p>
                </article>
              </>
            )}
          </div>
        </section>

        {/* 4. Special Event & Location */}
        <section id="undgn-event" className="undgn-sec undgn-paper">
          <BotanicalLeafCorner className="undgn-leaf--bl" />
          <h2 className="undgn-heading">Hari Spesial</h2>
          <div className="undgn-underline" />

          <div className="undgn-event-stack">
            <article className="undgn-event-card">
              <span className="undgn-event-card__title">{copy.event1Title}</span>
              <span className="undgn-event-card__day">{dateParts.weekday}</span>
              <strong className="undgn-event-card__num">{dateParts.dayNumber}</strong>
              <span className="undgn-event-card__month">{dateParts.monthYear}</span>
              <p>Pukul {draft.akadTime || '08.00 - 10.00 WIB'}</p>
              <small>{draft.location || 'Gedung Grand Ballroom, Jakarta'}</small>
            </article>

            <article className="undgn-event-card">
              <span className="undgn-event-card__title">{copy.event2Title}</span>
              <span className="undgn-event-card__day">{dateParts.weekday}</span>
              <strong className="undgn-event-card__num">{dateParts.dayNumber}</strong>
              <span className="undgn-event-card__month">{dateParts.monthYear}</span>
              <p>Pukul {draft.resepsiTime || '11.00 - 14.00 WIB'}</p>
              <small>{draft.location || 'Gedung Grand Ballroom, Jakarta'}</small>
            </article>
          </div>

          <div className="undgn-location-box">
            <h3>Lokasi Acara</h3>
            <p>{draft.location || 'Gedung Grand Ballroom, Jakarta'}</p>
            <a
              className="undgn-btn-outline"
              href={draft.mapsUrl || `https://maps.google.com/?q=${encodeURIComponent(draft.location || 'Jakarta')}`}
              target="_blank"
              rel="noreferrer"
            >
              ⌖ Lihat Lokasi
            </a>
            <small>Klik untuk petunjuk arah Google Maps</small>
          </div>
        </section>

        {/* 5. Interactive Gallery with Thumbnail Strip */}
        <section id="undgn-galleries" className="undgn-sec undgn-paper">
          <h2 className="undgn-heading">Galeri</h2>
          <div className="undgn-underline" />

          <div className="undgn-gallery-main">
            <img src={activeGallerySrc} alt={`Galeri ${activeSlide + 1}`} />
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  className="undgn-gallery-arrow undgn-gallery-arrow--prev"
                  aria-label="Foto sebelumnya"
                  onClick={() => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="undgn-gallery-arrow undgn-gallery-arrow--next"
                  aria-label="Foto berikutnya"
                  onClick={() => setActiveSlide((prev) => (prev + 1) % slides.length)}
                >
                  ›
                </button>
              </>
            )}
          </div>

          {slides.length > 1 && (
            <div className="undgn-gallery-thumbs">
              {slides.map((src, idx) => (
                <button
                  key={`${idx}-${src.slice(0, 20)}`}
                  type="button"
                  className={`undgn-thumb${idx === activeSlide ? ' is-active' : ''}`}
                  onClick={() => setActiveSlide(idx)}
                  aria-label={`Pilih foto ${idx + 1}`}
                >
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 6. Collapsible Digital Gift */}
        {hasBankGift && (
          <section id="undgn-gifts" className="undgn-sec undgn-paper">
            <h2 className="undgn-heading">
              {copy.isCouple ? 'Amplop Digital' : 'Apresiasi Digital'}
            </h2>
            <div className="undgn-underline" />
            <p className="undgn-body-text">
              Doa restu dan kehadiran Anda merupakan karunia terindah bagi kami. Apabila berkenan memberikan tanda kasih secara digital, dapat melalui rekening berikut:
            </p>
            <button
              type="button"
              className="undgn-btn-outline"
              onClick={() => setGiftVisible((prev) => !prev)}
            >
              {giftVisible ? 'Sembunyikan Rekening' : 'Tampilkan Amplop Digital'}
            </button>

            {giftVisible && (
              <div className="undgn-gift-card">
                <strong>{draft.bankName}</strong>
                <div className="undgn-gift-card__acc">{draft.bankAccount}</div>
                <span>a.n. {draft.bankHolder || first || copy.coupleHeading}</span>
                <button type="button" className="undgn-btn-outline" onClick={handleCopyBank}>
                  {copied ? '✓ Tersalin' : 'Salin Nomor Rekening'}
                </button>
              </div>
            )}
          </section>
        )}

        {/* 7. RSVP & Olive-Gold Comment Cards */}
        {plan !== 'basic' && (
          <section id="undgn-comment" className="undgn-sec undgn-paper">
            <h2 className="undgn-heading">Ucapan Selamat</h2>
            <div className="undgn-underline" />
            <p className="undgn-body-text">
              Silakan memberikan doa dan konfirmasi kehadiran Anda.
            </p>

            <form className="undgn-comment-form" onSubmit={onSubmit} noValidate>
              <input
                name="name"
                className="input"
                placeholder="Nama Tamu"
                aria-label="Nama Tamu"
                value={form.name}
                onChange={onChange}
              />
              <select
                name="attendance"
                className="input"
                aria-label="Konfirmasi Kehadiran"
                value={form.attendance}
                onChange={onChange}
              >
                <option>Hadir</option>
                <option>Tidak hadir</option>
                <option>Ragu</option>
              </select>
              <textarea
                name="message"
                rows="3"
                className="input"
                placeholder="Tulis ucapan dan doa terbaik..."
                aria-label="Ucapan & Doa"
                value={form.message}
                onChange={onChange}
              />
              {error && <p className="error-text" role="alert">{error}</p>}
              {sent && !error && (
                <p className="hint" role="status">
                  {wishes.length > 0
                    ? 'Terima kasih, ucapan & konfirmasi Anda telah tercatat.'
                    : 'Konfirmasi tampil dalam mode pratinjau.'}
                </p>
              )}
              <button type="submit" className="undgn-btn-solid" disabled={sending}>
                {sending ? 'Mengirim…' : 'Kirim Ucapan'}
              </button>
            </form>

            {wishes.length > 0 && (
              <ul className="undgn-comments-list">
                {wishes.map((w) => {
                  const statusLabel = formatAttendanceLabel(w.kehadiran || w.attendance);
                  const isAbsent = statusLabel === 'Tidak hadir';
                  return (
                    <li key={w.id} className="undgn-comment-card">
                      <div className="undgn-comment-card__head">
                        <strong>{w.nama || w.name}</strong>
                        <span className={`undgn-att-pill${isAbsent ? ' is-absent' : ''}`}>
                          {statusLabel}
                        </span>
                      </div>
                      <p>{w.ucapan || w.message}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* 8. Curved Closing Card & Footer */}
        <section id="undgn-closing" className="undgn-sec undgn-closing-card">
          <p className="undgn-body-text">
            Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.
          </p>
          <div className="undgn-circle-frame">
            <img src={coverPhoto} alt={titleText} />
          </div>
          <h3 className="undgn-closing-sig">
            {first}
            {second ? ` & ${second}` : ''}
          </h3>
        </section>

        <footer className="undgn-footer">
          <BotanicalLeafCorner className="undgn-leaf--bl" />
          <p>
            Designed with <span style={{ color: '#dc2626' }}>❤</span> by Pride Studio · ©2026
          </p>
        </footer>

        {/* Spinning Vinyl Music Button */}
        {draft.musicEnabled !== false && (
          <button
            type="button"
            className={`undgn-vinyl-btn${playing ? ' is-playing' : ''}`}
            onClick={toggleMusic}
            title={playing ? `Jeda musik: ${resolvedMusic.name}` : `Putar musik: ${resolvedMusic.name}`}
            aria-label={playing ? `Jeda musik ${resolvedMusic.name}` : `Putar musik ${resolvedMusic.name}`}
          >
            <span className="undgn-vinyl-btn__center" aria-hidden="true">♫</span>
          </button>
        )}

        {/* Fixed Bottom Navigation Bar */}
        <nav className="undgn-bottom-nav" aria-label="Navigasi bagian undangan">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`undgn-bottom-nav__item${activeNav === item.id ? ' is-active' : ''}`}
              onClick={() => jumpTo(item.id)}
            >
              <i aria-hidden="true">{item.icon}</i>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </main>
    </div>
  );
}
