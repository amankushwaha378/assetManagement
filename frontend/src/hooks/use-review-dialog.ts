import { toast } from "sonner";
import { requestCode } from "@/features/requests/lib/requests.format";
import type { ReviewDecision } from "@/features/requests/lib/requests.types";
import { useReviewRequest } from "@/hooks/useRequests";
import { ApiError } from "@/lib/api";

export function useReviewDialog(close: () => void, refresh: () => void) {
  const review = useReviewRequest();

  function submit(id: number, decision: ReviewDecision, remarks: string) {
    review.mutate(
      { id, decision, remarks: remarks || undefined },
      {
        onSuccess: () => {
          toast.success(`${requestCode(id)} ${decision.toLowerCase()}`);
          close();
        },
        onError: (error) => {
          if (error instanceof ApiError && [400, 409].includes(error.status)) {
            refresh();
          }
        },
      },
    );
  }

  return { ...review, submit };
}
