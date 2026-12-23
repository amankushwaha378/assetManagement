import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function ScrollableTabs({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState(0);

  useLayoutEffect(() => {
    const list = frame.current?.firstElementChild;
    if (!(list instanceof HTMLElement)) return;

    const update = () => {
      const left = list.scrollLeft > 1;
      const right = list.scrollWidth - list.clientWidth - list.scrollLeft > 1;
      setEdges((left ? 1 : 0) + (right ? 2 : 0));
    };
    const observer = new ResizeObserver(update);
    observer.observe(list);
    for (const tab of list.children) observer.observe(tab);

    const selected = list.querySelector(
      '[aria-selected="true"], [aria-current="page"]',
    );
    if (
      selected &&
      selected.getBoundingClientRect().right >
        list.getBoundingClientRect().right
    ) {
      list.scrollLeft +=
        selected.getBoundingClientRect().right -
        list.getBoundingClientRect().right;
    }
    list.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", update);
    };
  }, []);

  const scroll = (direction: number) => {
    const list = frame.current?.firstElementChild;
    if (!(list instanceof HTMLElement)) return;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    list.scrollBy({
      left: direction * list.clientWidth * 0.7,
      behavior: reducedMotion ? "instant" : "smooth",
    });
  };

  return (
    <div
      ref={frame}
      data-slot="scrollable-tabs"
      className={cn("relative min-w-0 max-w-full", className)}
    >
      {children}
      {edges !== 0 &&
        [
          {
            edge: 1,
            direction: -1,
            Icon: ChevronLeft,
            label: "Scroll tabs left",
            position: "left-0 bg-linear-to-r",
          },
          {
            edge: 2,
            direction: 1,
            Icon: ChevronRight,
            label: "Scroll tabs right",
            position: "right-0 bg-linear-to-l",
          },
        ].map(({ edge, direction, Icon, label, position }) => {
          const available = Boolean(edges & edge);
          return (
            <button
              key={edge}
              type="button"
              aria-label={label}
              aria-disabled={!available}
              tabIndex={available ? 0 : -1}
              className={cn(
                "absolute inset-y-0 grid w-9 place-items-center from-background from-65% to-transparent text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                position,
                !available &&
                  "pointer-events-none opacity-0 focus-visible:opacity-100",
              )}
              onClick={() => {
                if (available) scroll(direction);
              }}
            >
              <Icon aria-hidden="true" className="size-4" />
            </button>
          );
        })}
    </div>
  );
}
