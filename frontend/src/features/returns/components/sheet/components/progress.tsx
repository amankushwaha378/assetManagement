import { Check } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { queueStages } from "../../../lib/return-status";

const returnSteps = {
  INITIATED: {
    label: "Initiated",
    done: "Return initiated.",
    instruction: "Initiate the return to continue.",
  },
  RECEIVED: {
    label: "Received",
    done: "Physical receipt confirmed.",
    instruction: "Confirm physical receipt to continue.",
  },
  INSPECTED: {
    label: "Inspected",
    done: "Inspection saved.",
    instruction: "Save the inspection to continue.",
  },
  COMPLETED: {
    label: "Completed",
    done: "Return completed.",
    instruction: "Complete the return to close the assignment.",
  },
} satisfies Record<
  (typeof queueStages)[number],
  { label: string; done: string; instruction: string }
>;

export function ReturnProgress({ status }: { status: keyof typeof returnSteps }) {
  const current = queueStages.indexOf(status);

  return (
    <TooltipProvider delayDuration={250}>
      <ol
        aria-label="Return progress"
        className="grid px-2 py-1 @min-[17rem]/return-details:grid-cols-4"
      >
        {queueStages.map((stage, index) => {
          const step = returnSteps[stage];
          const done = index <= current;
          const next = index === current + 1;

          return (
            <li
              key={stage}
              aria-current={index === current ? "step" : undefined}
              className="relative min-w-0 not-last:pb-3 @min-[17rem]/return-details:not-last:pb-0"
            >
              {index < queueStages.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-4 left-4 h-full w-0.5 -translate-x-1/2 @min-[17rem]/return-details:left-1/2 @min-[17rem]/return-details:h-0.5 @min-[17rem]/return-details:w-full @min-[17rem]/return-details:translate-x-0 @min-[17rem]/return-details:-translate-y-1/2",
                    index < current ? "bg-primary" : "bg-border",
                  )}
                />
              )}
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    className={cn(
                      "flex min-h-8 cursor-help items-center gap-2 rounded-md text-xs font-medium wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring @min-[17rem]/return-details:flex-col @min-[17rem]/return-details:gap-1.5 @min-[17rem]/return-details:text-center",
                      next && "text-primary",
                      !done && !next && "text-muted-foreground",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "relative grid size-8 shrink-0 place-items-center rounded-full border text-xs tabular-nums",
                        done && "border-primary bg-primary text-primary-foreground",
                        next && "border-primary bg-card ring-2 ring-primary/20",
                        !done && !next && "bg-card",
                      )}
                    >
                      {done ? <Check className="size-4" /> : index + 1}
                    </span>
                    {step.label}
                  </span>
                </TooltipTrigger>
                <TooltipContent className="z-60">
                  {done ? step.done : step.instruction}
                </TooltipContent>
              </Tooltip>
            </li>
          );
        })}
      </ol>
    </TooltipProvider>
  );
}
