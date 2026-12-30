import { Button } from "@/components/ui/button";

export function PolicyVersionActions({ onClose }: { onClose: () => void }) {
  return <Button type="button" size="sm" variant="outline" onClick={onClose}>Close</Button>;
}
