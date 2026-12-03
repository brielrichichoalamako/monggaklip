import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Syarat & Ketentuan — Mongga Klip",
  description: "Syarat dan ketentuan penggunaan platform kampanye klip Mongga Klip.",
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-slate-800 sm:px-6 sm:py-16">
      <div className="mb-8">
        <Link href="/" className="text-sm font-medium text-indigo-600 hover:underline">
          ← Kembali ke Beranda
        </Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">Syarat &amp; Ketentuan</h1>
        <p className="mt-2 text-sm text-slate-500">Terakhir diperbarui: Desember 2026 · Mongga Klip (klip.monggadreams.com)</p>
      </div>

      <div className="space-y-6 text-sm leading-relaxed text-slate-700">
        <section>
          <h2 className="text-lg font-semibold text-slate-900">1. Ketentuan Umum</h2>
          <p className="mt-2">
            Dengan mendaftar dan menggunakan Mongga Klip di <strong>klip.monggadreams.com</strong>, Anda menyetujui
            aturan kampanye, proses verifikasi akun media sosial, serta mekanisme perhitungan dan pencairan pendapatan
            yang berlaku di platform ini.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">2. Kepatuhan Konten &amp; Anti-Manipulasi</h2>
          <p className="mt-2">
            Konten klip harus berasal dari bahan kampanye resmi yang disediakan, diunggah melalui akun media sosial
            milik Anda yang terverifikasi, dan bebas dari manipulasi views (bot/fake views). Pelanggaran dapat
            mengakibatkan penolakan kiriman atau penonaktifan akun.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">3. Perhitungan &amp; Pencairan Dana</h2>
          <p className="mt-2">
            Pendapatan dihitung berdasarkan views valid yang melewati ambang batas kampanye sesuai tarif CPM dan batas
            anggaran aktif. Rekap pendapatan diproses pada periode tutup buku bulanan dan dicairkan ke rekening bank
            terdaftar.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">4. Kontak</h2>
          <p className="mt-2">
            Pertanyaan mengenai syarat dan ketentuan ini dapat dikirimkan ke{" "}
            <a href="mailto:klipmonggadreams@gmail.com" className="font-medium text-indigo-600 hover:underline">
              klipmonggadreams@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
