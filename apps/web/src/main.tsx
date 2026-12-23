import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/almendra/latin-400.css";
import "@fontsource/almendra/latin-700.css";
import "@fontsource/alegreya-sans/latin-500.css";
import "@fontsource/alegreya-sans/latin-700.css";
import "@fontsource/alegreya-sans/latin-800.css";
import "./styles.css";
import { App } from "./App";
import { Backdrop } from "./ui/scene/Backdrop";

/** Rue témoin du futur jeu, à essayer sans se connecter : adresse /rue. */
const Street = lazy(() => import("./pages/Street").then((m) => ({ default: m.Street })));
const onStreet = window.location.pathname.replace(/\/$/, "") === "/rue";

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    {onStreet ? <Suspense fallback={null}><Street /></Suspense> : <><Backdrop /><App /></>}
  </StrictMode>,
);
