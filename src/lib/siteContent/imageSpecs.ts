/**
 * Panduan ukuran gambar landing (SSOT). Angka dihitung dari ukuran tampil di layout:
 * ukuran unggah = 2x ukuran tampil supaya tajam di layar retina.
 * Semua gambar diubah ke WebP otomatis, sisi terpanjang dibatasi 1600 px, maksimal 2 MB.
 */
export type ImageSpec = {
  /** Ukuran ideal untuk diunggah. */
  size: string;
  ratio: string;
  /** Tempat gambar tampil + saran isi. */
  note: string;
};

export const IMAGE_SPECS = {
  logo: {
    size: "256 × 256 px (atau lebar maks 640 × tinggi 128 px)",
    ratio: "Bebas, ikon kotak 1:1 paling aman",
    note: "Tampil setinggi 32 px di navbar, footer, halaman masuk/daftar, dan dashboard. Pakai PNG/WebP berlatar transparan. Jika logo sudah ada tulisan nama, matikan 'Tampilkan nama di samping logo'.",
  },
  heroMockup: {
    size: "720 × 1440 px",
    ratio: "1 : 2 (potret, seperti layar HP)",
    note: "Mengisi layar mockup HP di hero (tampil sekitar 240 × 480 px). Bagian tengah paling aman; sisi atas dan bawah bisa terpotong sedikit. Kartu saldo dan views tetap melayang di atasnya.",
  },
  campaignThumbnail: {
    size: "1280 × 720 px",
    ratio: "16 : 9",
    note: "Tampil di kartu kampanye (landing dan dashboard clipper). Hindari teks kecil di tepi karena bisa terpotong.",
  },
  step: {
    size: "800 × 450 px",
    ratio: "16 : 9",
    note: "Mengisi bagian atas kartu 'Cara kerja' (tampil sekitar 370 × 208 px). Letakkan objek penting di tengah, kosongkan tepi kiri-kanan karena bisa terpotong di layar kecil.",
  },
} as const satisfies Record<string, ImageSpec>;

export const IMAGE_FORMAT_NOTE = "JPG, PNG, atau WebP. Maksimal 2 MB.";
