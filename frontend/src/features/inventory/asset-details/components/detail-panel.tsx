import type { ReactNode } from "react";

export const assetFieldGrid =
  "grid flex-1 grid-cols-1 divide-y sm:grid-cols-2 sm:divide-y-0 sm:[&>div:nth-child(odd)]:border-r sm:[&>div:not(:nth-last-child(-n+2))]:border-b";

export function AssetDetailField({
  label,
  children,
  mono = false,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-center gap-0.5 px-5 py-3.5">
      <dt className="dash-label">{label}</dt>
      <dd
        className={`wrap-anywhere text-[13px] leading-5${mono ? " font-mono tabular-nums" : ""}`}
      >
        {children ?? "—"}
      </dd>
    </div>
  );
}

export function AssetDetailPanel({
  title,
  adornment,
  children,
}: {
  title: string;
  adornment?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className="dash-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      aria-label={title}
    >
      <header className="dash-panel-header shrink-0 flex-wrap">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="font-heading text-lg leading-6 font-semibold">
            {title}
          </h2>
        </div>
        {adornment}
      </header>
      {children}
    </section>
  );
}
