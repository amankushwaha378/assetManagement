import type { ReactNode } from "react";
import { Workflow } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { ThemeToggle } from "@/shared/theme";

export function AuthCard({
  headingId,
  title,
  description,
  children,
}: {
  headingId?: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="flex h-dvh flex-col overflow-hidden">
      <header className="flex shrink-0 justify-end px-3 py-1 sm:px-4 sm:py-2 [&_button]:pointer-coarse:size-11">
        <ThemeToggle />
      </header>
      <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto overscroll-contain scroll-py-3 px-3 pt-2 pb-4 sm:px-5 sm:pb-5">
        <Card className="my-auto w-full max-w-sm shrink-0 max-sm:[--card-spacing:--spacing(3)]">
          <CardHeader className="max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:items-center max-sm:gap-x-2">
            <div className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground sm:mb-2 sm:size-10">
              <Workflow className="size-5" />
            </div>
            <h1
              id={headingId}
              className="font-heading text-xl font-semibold wrap-anywhere sm:text-2xl"
            >
              {title}
            </h1>
            <CardDescription className="max-sm:col-span-2 max-sm:text-xs">
              {description}
            </CardDescription>
          </CardHeader>
          <CardContent>{children}</CardContent>
        </Card>
      </div>
    </main>
  );
}
