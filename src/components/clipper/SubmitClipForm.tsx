"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Select } from "@/components/ui/form";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import { PLATFORM_LABELS, type Platform } from "@/lib/constants";

type Account = { id: string; platform: Platform; username: string };

const URL_HINT: Record<Platform, string> = {
  TIKTOK: "https://vt.tiktok.com/... atau link video TikTok lengkap",
  INSTAGRAM: "https://www.instagram.com/reel/ABC123/",
  YOUTUBE: "https://www.youtube.com/shorts/abc123XYZ",
  FACEBOOK: "https://www.facebook.com/reel/123... (pastikan Reel bisa dilihat publik)",
};

export function SubmitClipForm({ campaignId, accounts }: { campaignId: string; accounts: Account[] }) {
  const { pending, run } = useApiAction();
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (accounts.length === 0) {
      if (accountId !== "") setAccountId("");
      return;
    }
    if (!accounts.some((a) => a.id === accountId)) {
      setAccountId(accounts[0]!.id);
    }
  }, [accounts, accountId]);

  const selected = accounts.find((a) => a.id === accountId);

  if (accounts.length === 0) {
    return (
      <div className="rounded-tremor-default border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
        <p className="text-tremor-default font-medium text-slate-900">Belum ada akun terverifikasi untuk kampanye ini</p>
        <p className="mt-1 text-tremor-label text-slate-500">Tambahkan akun sosial media dan tunggu verifikasi admin sebelum menyetor video.</p>
        <Button asChild size="sm" className="mt-4">
          <Link href="/dashboard/settings#akun-sosmed">Tambah akun sosmed</Link>
        </Button>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await run(() => postJson("/api/clipper/submissions", { campaignId, socialAccountId: accountId, videoUrl: url.trim() }));
        if (ok) setUrl("");
      }}
    >
      <Field label="Akun pengunggah" htmlFor="account">
        <Select id="account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {PLATFORM_LABELS[a.platform]} · @{a.username}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Link video" htmlFor="video-url" hint={selected ? `Contoh: ${URL_HINT[selected.platform]}` : undefined}>
        <Input id="video-url" type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Tempel link video yang sudah diunggah" />
      </Field>
      <Button type="submit" className="w-full" pending={pending} disabled={!url.trim()}>
        <Send className="h-4 w-4" aria-hidden /> {pending ? "Menyetor dan mengecek views..." : "Setor video"}
      </Button>
    </form>
  );
}
