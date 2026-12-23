import { useRef, useState, type ReactElement } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function ChartTooltip({
  children,
  label,
  value,
  detail,
  color,
}: {
  children: ReactElement;
  label: string;
  value: string;
  detail?: string;
  color: string;
}) {
  const [open, setOpen] = useState(false);
  const touch = useRef(false);

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        asChild
        onPointerDown={(event) => {
          touch.current = event.pointerType === "touch";
        }}
        onClick={(event) => {
          if (!touch.current) return;
          event.preventDefault();
          setOpen(true);
        }}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent
        aria-label={[label, value, detail].filter(Boolean).join(", ")}
      >
        <p className="font-medium wrap-anywhere">{label}</p>
        <p className="mt-1 flex items-center gap-1.5">
          <span
            className="size-2 shrink-0 rounded-xs"
            style={{ backgroundColor: color }}
          />
          <span className="font-mono tabular-nums">{value}</span>
          {detail && <span className="text-muted-foreground">{detail}</span>}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}
