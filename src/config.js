// Deep link chat Instagram resmi Pride Studio.
export const INSTAGRAM_USERNAME = 'bypride.studio';
export const instagramChatLink = 'https://ig.me/m/bypride.studio';

// Kontak & sosial media (kosongkan WhatsApp jika belum dikonfigurasi)
export const CONTACT = {
  instagram: '@bypride.studio',
  tiktok: '@bypride.studio',
  whatsapp: (import.meta.env.VITE_CONTACT_WHATSAPP || '').replace(/\D/g, ''),
  email: 'hello@bypride.studio',
};

// Backend API (production-first)
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api').replace(/\/+$/, '');
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

// Mode demo hanya aktif jika diaktifkan secara eksplisit
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';
