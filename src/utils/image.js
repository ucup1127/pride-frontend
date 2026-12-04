/**
 * Membaca file gambar lokal dan mengompresnya menjadi Data URL (JPEG/WEBP/PNG)
 * agar ringan disimpan di database.
 */
export function readAndCompressImage(file, { maxWidth = 1280, quality = 0.82, maxBytes = 1_500_000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('File tidak dipilih.'));
      return;
    }
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      reject(new Error('Format gambar harus PNG, JPG, atau WEBP.'));
      return;
    }
    if (file.size > maxBytes * 4) {
      reject(new Error('Ukuran file gambar terlalu besar (maksimal 6 MB sebelum kompresi).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File gambar tidak valid.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        if (compressed.length > maxBytes * 1.4) {
          reject(new Error('Ukuran gambar setelah kompresi masih terlalu besar.'));
          return;
        }
        resolve(compressed);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
