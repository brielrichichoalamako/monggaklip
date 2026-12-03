"use client";

import { useEffect, useMemo, useState } from "react";
import { ExternalLink, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { DEFAULT_LANDING_CONTENT } from "@/lib/siteContent/defaults";
import { IMAGE_SPECS } from "@/lib/siteContent/imageSpecs";
import { landingContentSchema, type LandingContent, type LandingSection } from "@/lib/siteContent/schema";
import {
  DraftProvider,
  ImageField,
  ListEditor,
  Section,
  TITLE_HINT,
  TextField,
  ToggleField,
  setIn,
  type Path,
} from "@/components/admin/landing/draft";

type TabId = "merek" | "menu" | "hero" | "langkah" | "kampanye" | "penghasilan" | "keunggulan" | "faq" | "cta";

const TABS: { id: TabId; label: string; hint: string; sections: LandingSection[] }[] = [
  { id: "merek", label: "Merek & SEO", hint: "Logo, nama, judul tab browser", sections: ["brand", "seo"] },
  { id: "menu", label: "Menu & footer", hint: "Navbar dan bagian bawah", sections: ["nav", "footer"] },
  { id: "hero", label: "Hero", hint: "Bagian paling atas + mockup HP", sections: ["hero", "stats"] },
  { id: "langkah", label: "Cara kerja", hint: "3 langkah + gambar", sections: ["steps"] },
  { id: "kampanye", label: "Kampanye", hint: "Daftar kampanye di landing", sections: ["campaigns"] },
  { id: "penghasilan", label: "Penghasilan", hint: "Simulasi cuan", sections: ["earnings"] },
  { id: "keunggulan", label: "Keunggulan", hint: "4 alasan memilih kami", sections: ["benefits"] },
  { id: "faq", label: "FAQ", hint: "Tanya jawab", sections: ["faq"] },
  { id: "cta", label: "Ajakan akhir", hint: "Banner daftar di bawah", sections: ["cta"] },
];

const SECTION_LABELS: Record<LandingSection, string> = {
  brand: "Merek",
  seo: "SEO",
  nav: "Menu",
  hero: "Hero",
  stats: "Statistik",
  steps: "Cara kerja",
  campaigns: "Kampanye",
  earnings: "Penghasilan",
  benefits: "Keunggulan",
  faq: "FAQ",
  cta: "Ajakan akhir",
  footer: "Footer",
};

/** Lokasi semua gambar di konten. Dipertahankan saat teks di-reset ke bawaan. */
const IMAGE_PATHS: Path[] = [
  ["brand", "logoKey"],
  ["hero", "mockupKey"],
  ["steps", "items", 0, "imageKey"],
  ["steps", "items", 1, "imageKey"],
  ["steps", "items", 2, "imageKey"],
];

function getAt(obj: unknown, path: Path): unknown {
  return path.reduce<unknown>((acc, k) => (acc == null ? undefined : (acc as Record<string | number, unknown>)[k]), obj);
}

export function LandingContentForm({ initial }: { initial: LandingContent }) {
  const { pending, run } = useApiAction();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [tab, setTab] = useState<TabId>("merek");

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  // Peringatan sebelum menutup tab jika masih ada perubahan yang belum disimpan.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const set = (path: Path, value: unknown) => setDraft((d) => setIn(d, path, value));

  function resetTab(id: TabId) {
    const current = TABS.find((t) => t.id === id);
    if (!current) return;
    let next = draft;
    for (const section of current.sections) next = setIn(next, [section], structuredClone(DEFAULT_LANDING_CONTENT[section]));
    // Teks kembali ke bawaan, gambar yang sudah diunggah tetap dipertahankan.
    for (const path of IMAGE_PATHS) {
      if (current.sections.includes(path[0] as LandingSection)) next = setIn(next, path, getAt(draft, path));
    }
    setDraft(next);
    toast.info("Teks dikembalikan ke bawaan. Klik Simpan untuk menerapkan.");
  }

  async function save() {
    const parsed = landingContentSchema.safeParse(draft);
    if (!parsed.success) {
      const issue = parsed.error.issues[0]!;
      const section = issue.path[0] as LandingSection;
      const target = TABS.find((t) => t.sections.includes(section));
      if (target) setTab(target.id);
      toast.error(`${SECTION_LABELS[section] ?? "Konten"} › ${issue.path.slice(1).join(" › ") || "-"}: ${issue.message}`);
      return;
    }
    await run(() => postJson("/api/admin/site-content", parsed.data), {
      success: "Konten landing disimpan dan langsung tayang",
      onSuccess: () => {
        setDraft(parsed.data);
        setSaved(parsed.data);
      },
    });
  }

  const active = TABS.find((t) => t.id === tab)!;

  return (
    <DraftProvider value={{ draft, set }}>
      <div data-unsaved-form={dirty ? "true" : undefined} className="grid gap-4 sm:gap-6 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Bagian landing" className="lg:sticky lg:top-6 lg:self-start">
          <ul className="scroll-row -mx-4 gap-1 px-4 pb-1 sm:mx-0 sm:px-0 lg:flex-col lg:overflow-visible lg:pb-0">
            {TABS.map((t) => (
              <li key={t.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setTab(t.id)}
                  aria-current={t.id === tab ? "page" : undefined}
                  className={cn(
                    "w-full whitespace-nowrap rounded-xl px-3.5 py-2.5 text-left transition-colors lg:whitespace-normal lg:py-2",
                    t.id === tab ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/90" : "text-slate-600 hover:bg-white/70",
                  )}
                >
                  <span className="block text-sm font-medium">{t.label}</span>
                  <span className="hidden text-xs text-slate-500 lg:block">{t.hint}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-4 pb-36 sm:space-y-5 sm:pb-24">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">{active.label}</h2>
              <p className="text-sm text-slate-500">{active.hint}</p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => resetTab(active.id)}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Kembalikan teks bawaan
            </Button>
          </div>

          {tab === "merek" ? <BrandTab /> : null}
          {tab === "menu" ? <MenuTab /> : null}
          {tab === "hero" ? <HeroTab /> : null}
          {tab === "langkah" ? <StepsTab /> : null}
          {tab === "kampanye" ? <CampaignsTab /> : null}
          {tab === "penghasilan" ? <EarningsTab /> : null}
          {tab === "keunggulan" ? <BenefitsTab /> : null}
          {tab === "faq" ? <FaqTab /> : null}
          {tab === "cta" ? <CtaTab /> : null}
        </div>
      </div>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6 lg:px-8">
          <p className="text-xs text-slate-500 sm:text-sm" role="status">
            {dirty ? "Ada perubahan yang belum disimpan." : "Semua perubahan sudah tersimpan."}
          </p>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="max-sm:shrink-0">
              <a href="/" target="_blank" rel="noopener noreferrer" aria-label="Lihat landing">
                <ExternalLink className="h-3.5 w-3.5" aria-hidden /> <span className="max-xs:hidden">Lihat landing</span>
              </a>
            </Button>
            <Button type="button" className="max-sm:flex-1" onClick={save} pending={pending} disabled={!dirty}>
              <Save className="h-4 w-4" aria-hidden /> {pending ? "Menyimpan..." : "Simpan perubahan"}
            </Button>
          </div>
        </div>
      </div>
    </DraftProvider>
  );
}

const WIDE = "sm:col-span-2";

function BrandTab() {
  return (
    <>
      <Section title="Merek" description="Dipakai di navbar, footer, halaman masuk/daftar, dan sidebar dashboard.">
        <TextField path={["brand", "name"]} label="Nama merek" />
        <ToggleField path={["brand", "showName"]} label="Tampilkan nama di samping logo" hint="Matikan jika gambar logo sudah memuat tulisan nama." />
        <ImageField path={["brand", "logoKey"]} label="Logo" spec={IMAGE_SPECS.logo} className={WIDE} />
      </Section>
      <Section title="SEO" description="Muncul di tab browser dan hasil pencarian Google.">
        <TextField path={["seo", "title"]} label="Judul situs" className={WIDE} />
        <TextField path={["seo", "description"]} label="Deskripsi" multiline rows={2} className={WIDE} hint="Idealnya 120-160 karakter." />
      </Section>
    </>
  );
}

function MenuTab() {
  return (
    <>
      <Section title="Navbar" description="Menu di bagian atas landing. Tautan #bagian menuju section di halaman yang sama.">
        <TextField path={["nav", "login"]} label="Tombol masuk" />
        <TextField path={["nav", "register"]} label="Tombol daftar" />
        <div className={WIDE}>
          <ListEditor
            path={["nav", "links"]}
            max={6}
            addLabel="Tambah menu"
            empty={{ href: "#", label: "Menu baru" }}
            itemLabel={(i) => `Menu ${i + 1}`}
            render={(p) => (
              <>
                <TextField path={[...p, "label"]} label="Teks" />
                <TextField path={[...p, "href"]} label="Tautan" hint="Contoh: #faq, /register, https://..." />
              </>
            )}
          />
        </div>
      </Section>
      <Section title="Footer">
        <TextField path={["footer", "tagline"]} label="Tagline" className={WIDE} />
        <TextField path={["footer", "copyright"]} label="Teks hak cipta" hint="Tampil setelah simbol © dan tahun." className={WIDE} />
        <div className={WIDE}>
          <ListEditor
            path={["footer", "links"]}
            max={8}
            addLabel="Tambah tautan"
            empty={{ href: "#", label: "Tautan baru" }}
            itemLabel={(i) => `Tautan ${i + 1}`}
            render={(p) => (
              <>
                <TextField path={[...p, "label"]} label="Teks" />
                <TextField path={[...p, "href"]} label="Tautan" />
              </>
            )}
          />
        </div>
      </Section>
    </>
  );
}

function HeroTab() {
  return (
    <>
      <Section title="Teks hero">
        <TextField path={["hero", "title"]} label="Judul" hint={TITLE_HINT} multiline rows={2} className={WIDE} />
        <TextField path={["hero", "description"]} label="Deskripsi" multiline rows={2} className={WIDE} />
        <TextField path={["hero", "primaryCta"]} label="Tombol utama" />
        <TextField path={["hero", "secondaryCta"]} label="Tombol kedua" />
        <TextField path={["hero", "badgeLive"]} label="Lencana saat ada kampanye" hint="{n} diganti jumlah kampanye berjalan." />
        <TextField path={["hero", "badgeIdle"]} label="Lencana saat belum ada kampanye" />
      </Section>
      <Section title="Mockup HP" description="Gambar yang tampil di layar HP pada hero. Kosongkan untuk memakai tampilan bawaan.">
        <ImageField path={["hero", "mockupKey"]} label="Gambar layar mockup" spec={IMAGE_SPECS.heroMockup} className={WIDE} />
        <TextField path={["hero", "visual", "balanceLabel"]} label="Kartu saldo: label" />
        <TextField path={["hero", "visual", "balanceValue"]} label="Kartu saldo: nilai" />
        <TextField path={["hero", "visual", "todayViews"]} label="Kartu views: nilai" />
        <TextField path={["hero", "visual", "todayLabel"]} label="Kartu views: keterangan" />
        <TextField path={["hero", "visual", "viewsBadge"]} label="Lencana views di layar bawaan" hint="Hanya tampil jika tidak ada gambar mockup." />
      </Section>
      <Section title="Label statistik" description="Angkanya otomatis dari data asli. Hanya labelnya yang bisa diubah.">
        <TextField path={["stats", "earnings"]} label="Total dibayarkan" />
        <TextField path={["stats", "views"]} label="Views terverifikasi" />
        <TextField path={["stats", "campaigns"]} label="Kampanye aktif" />
        <TextField path={["stats", "clippers"]} label="Clipper bergabung" />
      </Section>
    </>
  );
}

function StepsTab() {
  return (
    <>
      <Section title="Judul bagian">
        <TextField path={["steps", "eyebrow"]} label="Label kecil" />
        <TextField path={["steps", "title"]} label="Judul" hint={TITLE_HINT} />
      </Section>
      {[0, 1, 2].map((i) => (
        <Section key={i} title={`Langkah ${i + 1}`} description="Tanpa gambar, ilustrasi bawaan yang tampil.">
          <TextField path={["steps", "items", i, "title"]} label="Judul" />
          <TextField path={["steps", "items", i, "body"]} label="Penjelasan" multiline rows={2} />
          <ImageField path={["steps", "items", i, "imageKey"]} label="Gambar" spec={IMAGE_SPECS.step} className={WIDE} />
        </Section>
      ))}
      <Section title="Teks di ilustrasi bawaan" description="Hanya tampil jika langkah tidak memakai gambar.">
        <TextField path={["steps", "art", "approved"]} label="Lencana status" />
        <TextField path={["steps", "art", "balanceLabel"]} label="Label saldo" />
        <TextField path={["steps", "art", "balanceValue"]} label="Nilai saldo" />
        <TextField path={["steps", "art", "withdraw"]} label="Tombol tarik" />
      </Section>
    </>
  );
}

function CampaignsTab() {
  return (
    <Section title="Teks kampanye" description="Judul kampanye, harga, dan thumbnail diatur di menu Kampanye.">
      <TextField path={["campaigns", "eyebrow"]} label="Label kecil" />
      <TextField path={["campaigns", "title"]} label="Judul" hint={TITLE_HINT} />
      <TextField path={["campaigns", "description"]} label="Deskripsi" className={WIDE} />
      <TextField path={["campaigns", "cta"]} label="Tombol di bawah daftar" />
      <TextField path={["campaigns", "join"]} label="Tombol di kartu" />
      <TextField path={["campaigns", "running"]} label="Lencana status" />
      <TextField path={["campaigns", "per"]} label="Satuan tarif" />
      <TextField path={["campaigns", "left"]} label="Label sisa budget" />
      <TextField path={["campaigns", "chartTitle"]} label="Judul grafik" />
      <TextField path={["campaigns", "chartHint"]} label="Keterangan grafik" />
      <TextField path={["campaigns", "emptyTitle"]} label="Judul saat belum ada kampanye" />
      <TextField path={["campaigns", "emptyBody"]} label="Isi saat belum ada kampanye" />
      <TextField path={["campaigns", "emptyCta"]} label="Tombol saat belum ada kampanye" />
    </Section>
  );
}

function EarningsTab() {
  return (
    <Section title="Simulasi penghasilan">
      <TextField path={["earnings", "eyebrow"]} label="Label kecil" />
      <TextField path={["earnings", "title"]} label="Judul" hint={TITLE_HINT} />
      <TextField path={["earnings", "description"]} label="Deskripsi" className={WIDE} />
      <TextField path={["earnings", "exampleLabel"]} label="Label contoh" />
      <TextField path={["earnings", "chartTitle"]} label="Judul grafik" />
      <TextField path={["earnings", "per"]} label="Satuan tarif" />
      <TextField path={["earnings", "viewsUnit"]} label="Satuan views di grafik" />
      <TextField path={["earnings", "noRate"]} label="Teks saat tarif belum ada" />
      <TextField path={["earnings", "cta"]} label="Tombol" />
    </Section>
  );
}

function BenefitsTab() {
  return (
    <>
      <Section title="Judul bagian">
        <TextField path={["benefits", "eyebrow"]} label="Label kecil" />
        <TextField path={["benefits", "title"]} label="Judul" hint={TITLE_HINT} />
      </Section>
      {[0, 1, 2, 3].map((i) => (
        <Section key={i} title={`Keunggulan ${i + 1}`}>
          <TextField path={["benefits", "items", i, "title"]} label="Judul" />
          <TextField path={["benefits", "items", i, "body"]} label="Penjelasan" />
        </Section>
      ))}
    </>
  );
}

function FaqTab() {
  return (
    <>
      <Section title="Judul bagian">
        <TextField path={["faq", "eyebrow"]} label="Label kecil" />
        <TextField path={["faq", "title"]} label="Judul" hint={TITLE_HINT} />
      </Section>
      <Section
        title="Pertanyaan"
        description={
          <>
            Jawaban boleh memakai data otomatis: <code>{"{contoh_tarif}"}</code> <code>{"{contoh_hasil}"}</code> <code>{"{min_tarik}"}</code>{" "}
            <code>{"{biaya_transfer}"}</code>. Nilainya diambil dari kampanye dan pengaturan platform.
          </>
        }
      >
        <div className={WIDE}>
          <ListEditor
            path={["faq", "items"]}
            max={15}
            min={1}
            addLabel="Tambah pertanyaan"
            empty={{ q: "Pertanyaan baru?", a: "Jawaban." }}
            itemLabel={(i) => `Pertanyaan ${i + 1}`}
            render={(p) => (
              <>
                <TextField path={[...p, "q"]} label="Pertanyaan" className={WIDE} />
                <TextField path={[...p, "a"]} label="Jawaban" multiline rows={3} className={WIDE} />
              </>
            )}
          />
        </div>
      </Section>
    </>
  );
}

function CtaTab() {
  return (
    <Section title="Banner ajakan daftar">
      <TextField path={["cta", "title"]} label="Judul" hint={TITLE_HINT} className={WIDE} />
      <TextField path={["cta", "description"]} label="Deskripsi" className={WIDE} />
      <TextField path={["cta", "primary"]} label="Tombol utama" />
      <TextField path={["cta", "secondary"]} label="Tombol kedua" />
    </Section>
  );
}
