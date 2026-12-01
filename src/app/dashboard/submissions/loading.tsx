import { TablePageSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <TablePageSkeleton cols={5} tabs={5} search={false} />;
}
