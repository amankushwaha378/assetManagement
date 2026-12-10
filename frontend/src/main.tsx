import { lazy, StrictMode, Suspense } from "react";
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { ThemeSync } from "@/shared/theme";
import { App } from "./app";
import { ApiError } from "@/services/api";
import { clearPrivateQueries, sessionKey } from "@/services/session";
import "./index.css";

const ComponentPreview = import.meta.env.DEV ? lazy(() => import("@/pages/component-preview")) : null;
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15_000 } },
  queryCache: new QueryCache({
    onError(error, query) {
      if (!(error instanceof ApiError) || query.meta?.public || query.queryKey[0] === sessionKey[0]) return;
      if (error.status === 403 && (error.details as { code?: string } | undefined)?.code === "PASSWORD_CHANGE_REQUIRED") {
        void queryClient.invalidateQueries({ queryKey: sessionKey });
      }
      if (error.status === 401) {
        queryClient.setQueryData(sessionKey, null);
        void clearPrivateQueries(queryClient);
      }
    },
  }),
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeSync />
    <Toaster />
    <QueryClientProvider client={queryClient}><BrowserRouter>
      <Suspense fallback={<p className="p-4">Loading…</p>}>
        <App componentPreview={ComponentPreview && <ComponentPreview />} />
      </Suspense>
    </BrowserRouter></QueryClientProvider>
  </StrictMode>,
);
