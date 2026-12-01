import { RadioTower } from "lucide-react";
import { ManualViewsButton } from "@/components/admin/SubmissionActions";
import { MANUAL_VIEWS_REASON_LABELS, type ManualViewsReason } from "@/lib/constants";

/**
 * Input views manual hanya muncul bila pengecekan otomatis tidak bisa jalan (lihat services/viewSource.ts).
 * Selain itu views terisi sendiri, jadi cukup keterangan "Otomatis".
 */
export function ManualViewsCell({
  submissionId,
  currentViews,
  reason,
}: {
  submissionId: string;
  currentViews: number;
  reason: ManualViewsReason | undefined;
}) {
  if (!reason) {
    return (
      <span className="inline-flex items-center gap-1 text-tremor-label text-slate-400">
        <RadioTower className="h-3 w-3" aria-hidden /> Otomatis
      </span>
    );
  }
  return (
    <div className="flex flex-col items-end gap-1 max-md:items-stretch">
      <ManualViewsButton submissionId={submissionId} currentViews={currentViews} />
      <span className="text-tremor-label text-amber-700">{MANUAL_VIEWS_REASON_LABELS[reason]}</span>
    </div>
  );
}
