import { lazy, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppProviders } from "@/app/providers/app-providers";
import { App } from "./app";
import "./index.css";

const ComponentPreview = import.meta.env.DEV ? lazy(() => import("@/pages/component-preview")) : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppProviders>
      <App componentPreview={ComponentPreview && <ComponentPreview />} />
    </AppProviders>
  </StrictMode>,
);
