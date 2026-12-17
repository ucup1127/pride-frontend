// Pustaka musik latar terpusat untuk Pride Digital Invitation.
// Untuk produksi jangka panjang tanpa ketergantungan host eksternal, simpan file .mp3
// berlisensi Pride Studio di /public/music/ dan perbarui properti `url` di bawah.
export const MUSIC_TRACKS = [
  {
    id: 'piano-1',
    name: 'Piano Romantis',
    mood: 'Lembut · Instrumental',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    designs: ['romantic', 'blush', 'olive-royal'],
    categories: ['Pernikahan'],
  },
  {
    id: 'classic-2',
    name: 'Classic Moments',
    mood: 'Klasik · Elegan',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    designs: ['classic', 'editorial'],
    categories: ['Pernikahan'],
  },
  {
    id: 'warm-3',
    name: 'Warm Memories',
    mood: 'Hangat · Akustik',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    designs: ['film'],
    categories: ['Anniversary & Reuni'],
  },
  {
    id: 'celebrate-4',
    name: 'A Little Celebration',
    mood: 'Ceria · Modern',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
    designs: ['playful'],
    categories: ['Ulang tahun', 'Wisuda'],
  },
  {
    id: 'dream-5',
    name: 'Dreamy Evening',
    mood: 'Dreamy · Tenang',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
    designs: ['minimal'],
    categories: ['Sempro/Semhas'],
  },
  {
    id: 'serene-6',
    name: 'Serene Garden',
    mood: 'Natural · Santai',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
    designs: ['botanical', 'arched'],
    categories: ['Aqiqah & Tasyakuran'],
  },
  {
    id: 'modern-7',
    name: 'Modern Love',
    mood: 'Modern · Instrumental',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3',
    designs: ['noir', 'modern'],
    categories: ['Acara kantor'],
  },
  {
    id: 'golden-8',
    name: 'Golden Hour',
    mood: 'Hangat · Cinematic',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3',
    designs: [],
    categories: ['Bukber & Khitanan'],
  },
];

export function getMusicById(id) {
  return MUSIC_TRACKS.find((track) => track.id === id) || null;
}

export function getDefaultMusic(template) {
  if (!template) return MUSIC_TRACKS[0];
  const category = template.category || '';
  const design = template.design || '';

  // Prioritaskan kecocokan kategori acara agar nuansa musik sesuai konteks (mis. Ulang Tahun vs Pernikahan),
  // lalu kecocokan gaya desain sebagai cadangan.
  if (category && category !== 'Pernikahan') {
    const byCategory = MUSIC_TRACKS.find((track) => track.categories.includes(category));
    if (byCategory) return byCategory;
  }

  if (design) {
    const byDesign = MUSIC_TRACKS.find((track) => track.designs.includes(design));
    if (byDesign) return byDesign;
  }

  if (category) {
    const byCategory = MUSIC_TRACKS.find((track) => track.categories.includes(category));
    if (byCategory) return byCategory;
  }

  return MUSIC_TRACKS[0];
}

export function resolveMusicTrack({ musicId, musicUrl, template } = {}) {
  const byId = getMusicById(musicId);
  if (byId) {
    return { ...byId, url: musicUrl || byId.url };
  }
  const fallback = getDefaultMusic(template);
  return musicUrl ? { ...fallback, url: musicUrl } : fallback;
}
