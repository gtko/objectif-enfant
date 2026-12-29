import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/onest/index.css";
import "@fontsource-variable/unbounded/index.css";
import "./styles.css";
import { App } from "./App";
import { Backdrop } from "./ui/scene/Backdrop";
import { Sky } from "./ui/Space";

/** Rue témoin du futur jeu, à essayer sans se connecter : adresse /rue. */
const Street = lazy(() => import("./pages/Street").then((m) => ({ default: m.Street })));
const onStreet = window.location.pathname.replace(/\/$/, "") === "/rue";

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    {onStreet ? <Suspense fallback={null}><Street /></Suspense> : <><Sky /><Backdrop /><App /></>}
  </StrictMode>,
);
