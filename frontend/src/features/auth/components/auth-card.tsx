import type { ReactNode } from "react";
import { Workflow } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { ThemeToggle } from "@/shared/theme";

export function AuthCard({ headingId, title, description, children }: {
  headingId?: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return <main className="flex h-dvh flex-col overflow-hidden">
    <header className="flex shrink-0 justify-end px-4 py-2"><ThemeToggle /></header>
    <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-5 pt-2 pb-5">
      <Card className="my-auto w-full max-w-sm shrink-0">
        <CardHeader>
          <div className="mb-2 grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground"><Workflow className="size-5" /></div>
          <h1 id={headingId} className="font-heading text-2xl font-semibold">{title}</h1>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </div>
  </main>;
}
