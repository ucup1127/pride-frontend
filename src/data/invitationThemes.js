// Konfigurasi profil desain, label adaptif per kategori, tipografi, dan animasi undangan.

export const CATEGORY_COPY = {
  'Pernikahan': {
    coupleHeading: 'MEMPELAI',
    defaultParent1: 'Putri dari Bapak Hendra & Ibu Sari',
    defaultParent2: 'Putra dari Bapak Ahmad & Ibu Dewi',
    event1Title: 'Akad Nikah / Pemberkatan',
    event2Title: 'Resepsi Pernikahan',
    defaultQuote:
      '“Dengan memohon rahmat dan ridho Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan kami.”',
  },
  'Ulang tahun': {
    coupleHeading: 'YANG BERBAHAGIA',
    defaultParent1: 'Mengundang sahabat & keluarga untuk merayakan momen bertambah usia bersama.',
    defaultParent2: '',
    event1Title: 'Welcome & Tiup Lilin',
    event2Title: 'Jamuan & Ramah Tamah',
    defaultQuote:
      '“Bertambah usia adalah alasan indah untuk berkumpul, tertawa, dan bersyukur bersama orang-orang tersayang.”',
  },
  'Wisuda': {
    coupleHeading: 'WISUDAWAN / WISUDAWATI',
    defaultParent1: 'Dengan penuh rasa syukur atas pencapaian kelulusan dan doa restu keluarga.',
    defaultParent2: '',
    event1Title: 'Prosesi Wisuda',
    event2Title: 'Syukuran & Foto Bersama',
    defaultQuote:
      '“Setiap langkah kerja keras akhirnya tiba pada momen penuh syukur ini. Kehadiran Anda melengkapi kebahagiaan kami.”',
  },
  'Sempro/Semhas': {
    coupleHeading: 'PENYAJI SEMINAR',
    defaultParent1: 'Memohon doa restu serta kehadiran Bapak/Ibu dan rekan-rekan mahasiswa.',
    defaultParent2: '',
    event1Title: 'Presentasi & Pemaparan',
    event2Title: 'Diskusi & Penutup',
    defaultQuote:
      '“Dengan kerendahan hati, kami mengundang Anda untuk menghadiri dan memberikan dukungan pada seminar akademik ini.”',
  },
  'Bukber & Khitanan': {
    coupleHeading: 'TUAN RUMAH / ANANDA',
    defaultParent1: 'Keluarga besar mengundang untuk mempererat silaturahmi dan berbagi kebahagiaan.',
    defaultParent2: '',
    event1Title: 'Doa Bersama & Pembukaan',
    event2Title: 'Jamuan & Silaturahmi',
    defaultQuote:
      '“Kebahagiaan terasa lebih hangat saat duduk bersama, berdoa, dan saling menyapa dalam suasana penuh keberkahan.”',
  },
  'Acara kantor': {
    coupleHeading: 'PENYELENGGARA',
    defaultParent1: 'Panitia & Tim Penyelenggara Acara Perusahaan',
    defaultParent2: '',
    event1Title: 'Registrasi & Sesi Utama',
    event2Title: 'Networking & Jamuan',
    defaultQuote:
      '“Merupakan kehormatan bagi kami untuk menyambut kehadiran Anda dalam agenda kolaborasi dan kebersamaan ini.”',
  },
  'Aqiqah & Tasyakuran': {
    coupleHeading: 'BUAH HATI KAMI',
    defaultParent1: 'Putra/Putri tercinta dari keluarga yang berbahagia',
    defaultParent2: '',
    event1Title: 'Pembacaan Doa & Tasyakuran',
    event2Title: 'Ramah Tamah Keluarga',
    defaultQuote:
      '“Semoga ananda tumbuh menjadi anak yang saleh/salehah, berbakti kepada orang tua, dan membawa keberkahan.”',
  },
  'Anniversary & Reuni': {
    coupleHeading: 'MOMEN BERSAMA',
    defaultParent1: 'Merayakan perjalanan, kenangan indah, dan kebersamaan yang terus terjalin.',
    defaultParent2: '',
    event1Title: 'Pembukaan & Kilas Kenangan',
    event2Title: 'Makan Bersama & Hiburan',
    defaultQuote:
      '“Waktu boleh berlalu, tetapi kenangan dan kebersamaan terbaik selalu layak dirayakan kembali bersama.”',
  },
};

export function getInvitationCopy(template) {
  return CATEGORY_COPY[template?.category] || CATEGORY_COPY['Pernikahan'];
}

export const DESIGN_PROFILES = {
  editorial: {
    id: 'editorial',
    label: 'Editorial Split',
    layout: 'split-editorial',
    ornament: 'line',
    badge: 'EDITORIAL EDITION',
    motion: 'slide',
  },
  botanical: {
    id: 'botanical',
    label: 'Botanical Organik',
    layout: 'botanical-organic',
    ornament: 'leaf',
    badge: 'BOTANICAL GARDEN',
    motion: 'float',
  },
  noir: {
    id: 'noir',
    label: 'Noir Luxury',
    layout: 'noir-luxury',
    ornament: 'diamond',
    badge: 'MIDNIGHT LUXURY',
    motion: 'glow',
  },
  romantic: {
    id: 'romantic',
    label: 'Romantic Script',
    layout: 'romantic-script',
    ornament: 'petal',
    badge: 'ROMANTIC COLLECTION',
    motion: 'petals',
  },
  minimal: {
    id: 'minimal',
    label: 'Swiss Minimal',
    layout: 'swiss-minimal',
    ornament: 'index',
    badge: 'MINIMAL SERIES',
    motion: 'clean',
  },
  playful: {
    id: 'playful',
    label: 'Festive Playful',
    layout: 'playful-festive',
    ornament: 'confetti',
    badge: 'CELEBRATION MODE',
    motion: 'bounce',
  },
  classic: {
    id: 'classic',
    label: 'Classic Heritage',
    layout: 'classic-heritage',
    ornament: 'crest',
    badge: 'HERITAGE CLASSIC',
    motion: 'fade',
  },
  modern: {
    id: 'modern',
    label: 'Modern Glass',
    layout: 'modern-hero',
    ornament: 'grid',
    badge: 'CONTEMPORARY',
    motion: 'slide',
  },
  arched: {
    id: 'arched',
    label: 'Arched Gate',
    layout: 'arch-gate',
    ornament: 'arch',
    badge: 'ARCHED GALLERY',
    motion: 'rise',
  },
  film: {
    id: 'film',
    label: 'Vintage Filmstrip',
    layout: 'film-analog',
    ornament: 'sprocket',
    badge: 'ANALOG 35MM',
    motion: 'shutter',
  },
};

export function getDesignProfile(design) {
  return DESIGN_PROFILES[design] || DESIGN_PROFILES.editorial;
}
