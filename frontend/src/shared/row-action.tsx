import type { ComponentProps } from "react";
import { ChevronsRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function RowDetailButton({
  children,
  className,
  ...props
}: ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      data-row-action=""
      {...props}
      className={cn("group/row-detail text-left text-primary hover:underline", className)}
    >
      {children}
      <ChevronsRight
        aria-hidden="true"
        className="pointer-events-none ms-1 inline-block size-3.5 align-middle opacity-0 transition-opacity group-hover/row-detail:opacity-100 group-focus-visible/row-detail:opacity-100 motion-reduce:transition-none"
      />
    </button>
  );
}
