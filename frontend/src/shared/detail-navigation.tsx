import { ArrowLeft } from "lucide-react";
import type { ComponentProps } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function DetailLink(
  props: Omit<ComponentProps<typeof Link>, "state" | "replace">,
) {
  return <Link {...props} state={{ openedFromDetailLink: true }} />;
}

export function DetailBack({
  fallback,
  fallbackLabel,
}: {
  fallback: string;
  fallbackLabel: string;
}) {
  const { state } = useLocation();
  const navigate = useNavigate();
  const className =
    "justify-self-start text-muted-foreground max-sm:h-11 pointer-coarse:h-11";
  if (
    state?.openedFromDetailLink === true ||
    state?.openedFromProfileLink === true
  ) {
    return (
      <Button
        type="button"
        variant="ghost"
        className={className}
        onClick={() => navigate(-1)}
      >
        <ArrowLeft data-icon="inline-start" />
        Back
      </Button>
    );
  }
  return (
    <Button asChild variant="ghost" className={className}>
      <Link to={fallback} replace>
        <ArrowLeft data-icon="inline-start" />
        {fallbackLabel}
      </Link>
    </Button>
  );
}
