import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Kebijakan Privasi — Mongga Klip",
  description: "Kebijakan privasi pengumpulan, penggunaan, dan perlindungan data pengguna di platform Mongga Klip.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-slate-800 sm:px-6 sm:py-16">
      <div className="mb-8">
        <Link href="/" className="text-sm font-medium text-indigo-600 hover:underline">
          ← Kembali ke Beranda
        </Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">Kebijakan Privasi</h1>
        <p className="mt-2 text-sm text-slate-500">Terakhir diperbarui: Desember 2026 · Mongga Klip (klip.monggadreams.com)</p>
      </div>

      <div className="space-y-6 text-sm leading-relaxed text-slate-700">
        <section>
          <h2 className="text-lg font-semibold text-slate-900">1. Informasi yang Kami Kumpulkan</h2>
          <p className="mt-2">
            Saat Anda mendaftar dan menggunakan Mongga Klip (termasuk melalui Masuk dengan Google), kami mengumpulkan
            informasi akun dasar seperti nama, alamat email, foto profil, nomor WhatsApp (opsional), tautan akun media
            sosial publik yang Anda daftarkan, tautan video kiriman kampanye, serta informasi rekening bank yang Anda
            berikan untuk keperluan pencairan dana.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">2. Penggunaan Informasi</h2>
          <p className="mt-2">Data yang dikumpulkan digunakan semata-mata untuk:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Mengautentikasi akun dan menjaga keamanan sesi Anda.</li>
            <li>Memverifikasi kepemilikan akun media sosial dan menghitung metrik views publik atas klip yang disetor.</li>
            <li>Memproses perhitungan pendapatan, tutup buku bulanan, dan pencairan dana ke rekening Anda.</li>
            <li>Mengirimkan email transaksional seperti verifikasi akun, reset kata sandi, dan pemberitahuan terkait akun.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">3. Penyimpanan &amp; Keamanan Data</h2>
          <p className="mt-2">
            Kami menyimpan data pada server terkelola dengan akses terbatas, kata sandi di-hash dengan algoritma standar
            industri, dan bukti transfer disimpan secara privat serta hanya dapat diakses oleh pihak yang berwenang. Kami
            tidak pernah menjual data pribadi Anda kepada pihak ketiga.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">4. Hak Pengguna &amp; Kontak</h2>
          <p className="mt-2">
            Anda dapat memperbarui informasi profil kapan saja melalui halaman Pengaturan akun, atau menghubungi tim
            kami di{" "}
            <a href="mailto:klipmonggadreams@gmail.com" className="font-medium text-indigo-600 hover:underline">
              klipmonggadreams@gmail.com
            </a>{" "}
            untuk permintaan akses maupun penghapusan akun.
          </p>
        </section>
      </div>
    </main>
  );
}
