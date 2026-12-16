import * as React from "react"
import { cn } from "cn"

function Table({ className, scrollLabel, scrollKey, empty, responsive = false, ...props }: React.ComponentProps<"table"> & {
  scrollLabel: string
  scrollKey?: string
  empty?: React.ReactNode
  responsive?: boolean
}) {
  const viewport = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    viewport.current?.scrollTo({ top: 0, ...(responsive ? { left: 0 } : {}), behavior: "instant" })
  }, [scrollKey, responsive])

  React.useLayoutEffect(() => {
    const scroller = viewport.current
    const workspace = scroller?.closest<HTMLElement>("[data-fit-table]")
    const inSheet = workspace?.dataset.slot === "sheet-body"
    const footer = scroller?.nextElementSibling
    const panel = scroller?.closest(".dash-panel") ?? scroller?.parentElement
    if (!scroller || !workspace || !panel || (!inSheet && footer?.getAttribute("data-slot") !== "table-pagination")) return

    const fit = () => {
      const bounds = scroller.getBoundingClientRect()
      const tableTop = bounds.top - workspace.getBoundingClientRect().top + workspace.scrollTop
      const panelEnd = panel.getBoundingClientRect().bottom - bounds.bottom
      const inset = parseFloat(getComputedStyle(workspace).paddingBottom)
      const height = `${Math.floor(workspace.clientHeight - tableTop - panelEnd - inset)}px`
      if (scroller.style.getPropertyValue("--table-available-height") !== height) {
        scroller.style.setProperty("--table-available-height", height)
      }
    }

    const observer = new ResizeObserver(fit)
    if (footer) observer.observe(footer)
    for (let element: HTMLElement | null = scroller; element; element = element.parentElement) {
      observer.observe(element)
      if (element === workspace) break
      if (inSheet) {
        // Content above the table can move it without resizing the sheet body.
        for (let sibling = element.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
          observer.observe(sibling)
        }
      }
    }
    fit()
    return () => {
      observer.disconnect()
      scroller.style.removeProperty("--table-available-height")
    }
  }, [])

  return (
    <div
      ref={viewport}
      data-slot="table-container"
      data-responsive-table={responsive || undefined}
      role="region"
      aria-label={scrollLabel}
      tabIndex={0}
      className="relative isolate h-[var(--table-height,max(var(--table-min-height),var(--table-available-height,var(--table-viewport-height))))] max-h-(--table-max-height) w-full scroll-pt-12 overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm", className)}
        {...props}
      />
      {empty && <div className="sticky left-0 grid w-full justify-items-center gap-2 px-4 py-8 text-center">{empty}</div>}
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("sticky top-0 z-10 bg-[var(--dash-raised,var(--muted))] shadow-[inset_0_-1px_0_var(--border)] [&_tr]:border-b [&_tr:hover]:bg-transparent", className)}
      {...props}
    />
  )
}

function TablePanelHeader({ title, description, children, heading: Heading = "h2" }: {
  title: string
  description?: React.ReactNode
  children?: React.ReactNode
  heading?: "h2" | "h3"
}) {
  return (
    <header data-slot="table-panel-header" className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b px-4 py-2.5">
      <div className="min-w-0">
        <Heading className="font-heading text-base leading-6 font-semibold wrap-anywhere">{title}</Heading>
        {description && <div className="mt-1 text-xs text-muted-foreground">{description}</div>}
      </div>
      {children && <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">{children}</div>}
    </header>
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-9 px-3 text-left align-middle text-xs leading-4 font-semibold whitespace-nowrap text-muted-foreground first:pl-4 last:pr-4",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "px-3 py-2 align-middle whitespace-nowrap first:pl-4 last:pr-4 [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TablePanelHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
