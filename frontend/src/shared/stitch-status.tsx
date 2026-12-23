import { Badge, type BadgeTone } from "@/components/ui/badge";

export function DashStatus({
  label,
  tone,
  uppercase,
}: {
  label: string;
  tone: BadgeTone;
  uppercase?: boolean;
}) {
  return (
    <Badge variant={tone} className={uppercase ? "uppercase" : undefined}>
      {label}
    </Badge>
  );
}
