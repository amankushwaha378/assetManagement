import {
  useCallback,
  useRef,
  useState,
  type ComponentProps,
  type MouseEvent,
} from "react";
import { useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";

export function RowDetailButton({
  className,
  ...props
}: ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      data-row-action=""
      {...props}
      className={cn("text-left text-primary hover:underline", className)}
    />
  );
}

export function useRowDetails<Id extends number | string = number>() {
  const [id, setId] = useState<Id | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const open = useCallback((event: MouseEvent<HTMLButtonElement>, id: Id) => {
    trigger.current = event.currentTarget;
    setId(id);
  }, []);
  return {
    id,
    open,
    close: () => setId(null),
    restoreFocus: () => {
      if (trigger.current?.isConnected) trigger.current.focus();
      else document.getElementById("stitch-main")?.focus();
    },
  };
}

export function useLinkedRowDetails(parameter: string) {
  const details = useRowDetails();
  const [params, setParams] = useSearchParams();
  const requestedId = Number(params.get(parameter));
  const linkedId =
    Number.isSafeInteger(requestedId) && requestedId > 0 ? requestedId : null;
  return {
    ...details,
    id: details.id ?? linkedId,
    linked: details.id === null && linkedId !== null,
    close: () => {
      details.close();
      if (linkedId !== null) {
        setParams(
          (current) => {
            const next = new URLSearchParams(current);
            next.delete(parameter);
            return next;
          },
          { replace: true },
        );
      }
    },
  };
}
