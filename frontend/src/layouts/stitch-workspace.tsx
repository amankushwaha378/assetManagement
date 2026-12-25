import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import type { User } from "@/features/auth/session";
import { cn } from "@/lib/utils";
import { usePreferences } from "@/store/preferences";
import type { NavigationGroup } from "./navigation";
import type { SignOut } from "./workspace/account-menu";
import {
  AssetDrawer,
  InspectAssetContext,
  type AssetDetailPerson,
  type AssetDrawerSelection,
} from "./workspace/asset-drawer";
import { WorkspaceHeader } from "./workspace/workspace-header";
import { WorkspaceSidebar } from "./workspace/workspace-sidebar";
import "@/features/dashboard/dashboard.css";

export { useInspectAsset } from "./workspace/asset-drawer";

const wideDesktopWidth = "(min-width: 80rem)";

function subscribeToWideDesktop(change: () => void) {
  const viewport = window.matchMedia(wideDesktopWidth);
  viewport.addEventListener("change", change);
  return () => viewport.removeEventListener("change", change);
}

function getWideDesktop() {
  return window.matchMedia(wideDesktopWidth).matches;
}

export interface StitchWorkspaceProps {
  user: User;
  groups: NavigationGroup[];
  onSignOut: SignOut;
}

export function StitchWorkspace({
  user,
  groups,
  onSignOut,
  title,
  counts,
  children,
  preview = false,
  documentScroll = false,
  detailPage = false,
  fitTable = false,
}: StitchWorkspaceProps & {
  title: string;
  counts: Record<string, number | undefined>;
  children: ReactNode;
  preview?: boolean;
  documentScroll?: boolean;
  detailPage?: boolean;
  fitTable?: boolean;
}) {
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const [selection, setSelection] = useState<AssetDrawerSelection | null>(null);
  const inspectTrigger = useRef<HTMLElement | null>(null);
  const inspect = useCallback(
    (id: number, tag: string, person?: AssetDetailPerson) => {
      inspectTrigger.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      setSelection({ id, tag, person });
    },
    [],
  );
  function closeRecord() {
    setSelection(null);
  }
  function restoreRecordFocus() {
    const trigger = inspectTrigger.current;
    if (trigger?.isConnected) trigger.focus();
    else document.getElementById("stitch-main")?.focus();
  }
  const { sidebarCollapsed, toggleSidebar } = usePreferences();
  const wideDesktop = useSyncExternalStore(
    subscribeToWideDesktop,
    getWideDesktop,
  );
  const [laptopExpanded, setLaptopExpanded] = useState(false);
  const compact = wideDesktop ? sidebarCollapsed : !laptopExpanded;
  useLayoutEffect(() => {
    const workspace = main.current;
    if (!workspace) return;
    workspace.scrollTo({ top: 0, behavior: "instant" });
    if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches)
      return;
    const animation = workspace.animate([{ opacity: 0.85 }, { opacity: 1 }], {
      duration: 170,
      easing: "ease-out",
    });
    return () => animation.cancel();
  }, [pathname]);
  return (
    <div
      data-scroll-mode={documentScroll ? "page" : undefined}
      className={cn(
        "dash-workspace flex",
        documentScroll ? "min-h-dvh" : "h-dvh overflow-hidden",
      )}
    >
      <a
        href="#stitch-main"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-background focus:p-2"
      >
        Skip to content
      </a>
      <aside
        id="desktop-navigation"
        className={cn(
          "hidden min-h-0 shrink-0 flex-col overflow-x-clip border-r bg-sidebar lg:flex motion-safe:transition-[width] motion-safe:duration-[230ms] motion-safe:ease-(--motion-ease-out)",
          documentScroll && "sticky top-0 h-dvh",
          compact ? "w-16" : "w-56",
        )}
      >
        <WorkspaceSidebar
          groups={groups}
          compact={compact}
          counts={counts}
        />
      </aside>
      <div
        className={cn(
          "min-w-0 flex-1",
          !documentScroll && "flex min-h-0 flex-col",
        )}
      >
        <WorkspaceHeader
          user={user}
          groups={groups}
          counts={counts}
          title={title}
          preview={preview}
          detailPage={detailPage}
          compact={compact}
          onSignOut={onSignOut}
          onToggleSidebar={
            wideDesktop
              ? toggleSidebar
              : () => setLaptopExpanded((expanded) => !expanded)
          }
        />
        <main
          ref={main}
          id="stitch-main"
          tabIndex={-1}
          data-fit-table={fitTable && !documentScroll ? "" : undefined}
          className={cn(
            "min-w-0 p-3 outline-none",
            documentScroll && !detailPage ? "sm:p-6" : "sm:p-4 xl:p-5",
            !documentScroll &&
              "dash-main relative min-h-0 flex-1 overflow-y-auto overscroll-y-contain",
          )}
        >
          <InspectAssetContext.Provider value={inspect}>
            {children}
          </InspectAssetContext.Provider>
        </main>
      </div>
      <AssetDrawer
        selection={selection}
        close={closeRecord}
        restoreFocus={restoreRecordFocus}
      />
    </div>
  );
}
