import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/almendra/latin-400.css";
import "@fontsource/almendra/latin-700.css";
import "@fontsource/alegreya-sans/latin-500.css";
import "@fontsource/alegreya-sans/latin-700.css";
import "@fontsource/alegreya-sans/latin-800.css";
import "./styles.css";
import { App } from "./App";
import { Backdrop } from "./ui/scene/Backdrop";

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <Backdrop />
    <App />
  </StrictMode>,
);
