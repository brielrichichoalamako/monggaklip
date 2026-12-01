import type { LandingContent } from "./schema";

/**
 * Isi bawaan landing page. Dipakai saat admin belum mengubah apa pun, dan sebagai
 * cadangan per bagian jika data tersimpan rusak.
 * Aturan teks: bahasa untuk clipper, singkat, tanpa istilah teknis.
 * Kata di antara *bintang* di judul akan di-highlight.
 *
 * Token FAQ: {contoh_tarif} {contoh_hasil} {min_tarik} {biaya_transfer}
 */
export const DEFAULT_LANDING_CONTENT: LandingContent = {
  brand: {
    name: process.env.NEXT_PUBLIC_APP_NAME ?? "Mongga Klip",
    logoKey: null,
    showName: true,
  },
  seo: {
    title: "Mongga Klip",
    description: "Platform clipping dengan bayaran per views untuk creator Indonesia.",
  },
  nav: {
    links: [
      { href: "#cara-kerja", label: "Cara kerja" },
      { href: "#kampanye", label: "Kampanye" },
      { href: "#penghasilan", label: "Penghasilan" },
      { href: "#faq", label: "FAQ" },
    ],
    login: "Masuk",
    register: "Daftar gratis",
  },
  hero: {
    badgeLive: "{n} kampanye sedang berjalan",
    badgeIdle: "Dibayar per 1.000 views",
    title: "Ubah klip jadi *cuan* dari setiap *views*",
    description: "Pilih kampanye, upload klip, dapat bayaran dari views.",
    primaryCta: "Mulai gratis",
    secondaryCta: "Lihat kampanye",
    mockupKey: null,
    visual: {
      viewsBadge: "128.4K views",
      balanceLabel: "Saldo",
      balanceValue: "Rp 1.250.000",
      todayViews: "+12,4K views",
      todayLabel: "Hari ini",
    },
  },
  stats: {
    earnings: "Dibayarkan ke clipper",
    views: "Views terverifikasi",
    campaigns: "Kampanye aktif",
    clippers: "Clipper bergabung",
  },
  steps: {
    eyebrow: "Cara kerja",
    title: "Mulai cuan dalam *3 langkah*",
    items: [
      { id: "join", title: "Daftar gratis", body: "Buat akun dan hubungkan sosmed.", imageKey: null },
      { id: "post", title: "Upload klip", body: "Potong video kampanye, lalu setor linknya.", imageKey: null },
      { id: "earn", title: "Terima bayaran", body: "Views naik, saldo naik. Tarik kapan saja.", imageKey: null },
    ],
    art: { approved: "Disetujui", balanceLabel: "Saldo", balanceValue: "Rp 850.000", withdraw: "Tarik saldo" },
  },
  campaigns: {
    eyebrow: "Kampanye",
    title: "Kampanye *terbuka* sekarang",
    description: "Pilih yang paling cocok dengan gayamu.",
    cta: "Daftar untuk ikut",
    join: "Ikuti",
    running: "Berjalan",
    per: "per 1.000 views",
    left: "Sisa budget",
    chartTitle: "Tarif per platform",
    chartHint: "Tarif tertinggi per 1.000 views",
    emptyTitle: "Kampanye baru segera hadir",
    emptyBody: "Daftar sekarang, biar siap saat dibuka.",
    emptyCta: "Daftar gratis",
  },
  earnings: {
    eyebrow: "Penghasilan",
    title: "Lihat *potensi* cuanmu",
    description: "Makin banyak views, makin besar bayaranmu.",
    exampleLabel: "100.000 views",
    chartTitle: "Estimasi penghasilan",
    per: "per 1.000 views",
    noRate: "Segera hadir",
    cta: "Mulai",
    viewsUnit: "views",
  },
  benefits: {
    eyebrow: "Kenapa Mongga Klip",
    title: "Kerja tenang, *bayaran jelas*",
    items: [
      { id: "pay", title: "Bayaran jelas", body: "Tarif tampil sebelum kamu mulai." },
      { id: "views", title: "Views otomatis", body: "Dihitung langsung, tanpa lapor manual." },
      { id: "proof", title: "Bukti transfer", body: "Setiap penarikan ada buktinya." },
      { id: "safe", title: "Akun aman", body: "Hanya karyamu yang dibayar." },
    ],
  },
  faq: {
    eyebrow: "FAQ",
    title: "Ada *pertanyaan*?",
    items: [
      {
        q: "Berapa bayaran yang saya dapat?",
        a: "Dibayar per 1.000 views. Contoh: 100.000 views dengan tarif {contoh_tarif} jadi {contoh_hasil}.",
      },
      {
        q: "Kapan views mulai dihitung?",
        a: "Setelah klip disetujui dan mencapai views minimum kampanye. Setelah itu setiap views baru menambah saldomu.",
      },
      {
        q: "Bagaimana cara menarik saldo?",
        a: "Ajukan dari menu Dompet, minimal {min_tarik}. Diproses 1-2 hari kerja, biaya transfer {biaya_transfer}, lengkap dengan bukti transfer.",
      },
      {
        q: "Kenapa akun sosmed harus diverifikasi?",
        a: "Supaya hanya pemilik akun yang dibayar. Tempel kode di bio, dan kodenya boleh dihapus setelah verifikasi.",
      },
      {
        q: "Apakah ada biaya daftar?",
        a: "Tidak ada. Biaya hanya berlaku saat transfer penarikan.",
      },
    ],
  },
  cta: {
    title: "Siap ubah klipmu jadi *cuan*?",
    description: "Gratis, tanpa kontrak.",
    primary: "Daftar gratis",
    secondary: "Sudah punya akun",
  },
  footer: {
    tagline: "Platform clipping untuk creator Indonesia.",
    links: [
      { href: "#cara-kerja", label: "Cara kerja" },
      { href: "#kampanye", label: "Kampanye" },
      { href: "#faq", label: "FAQ" },
    ],
    copyright: "Mongga Klip",
  },
};
