import { CancelAssetRequest } from "@/features/requests/components/cancel-asset-request";

export function PersonalRequestActions({ id, close }: { id: number; close: () => void }) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
      <p className="flex-1 basis-48 text-xs text-muted-foreground">
        This request is still awaiting approval and can be
        withdrawn.
      </p>
      <CancelAssetRequest id={id} onSaved={close} />
    </section>
  );
}
