import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/newsreader/index.css";
import "@fontsource-variable/newsreader/wght-italic.css";
import "@fontsource-variable/instrument-sans/index.css";
import App from "./App";
import { ErrorBoundary } from "./components/shared/ErrorBoundary";
import "./styles/tailwind.css";
import "./styles/variables.css";
import "./styles/global.css";
import "./styles/components/rail.css";
import "./styles/components/shell.css";
import "./styles/components/chat.css";
import "./styles/landing.css";
import "./styles/auth.css";
import "./styles/cobalt.css";
import "./styles/button.css";
import "./styles/cortex.css";
import "./styles/archive.css";
import "./styles/settings.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
