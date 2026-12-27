import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./components/shared/ErrorBoundary";
import "./styles/tailwind.css";
import "./styles/variables.css";
import "./styles/global.css";
import "./styles/components/rail.css";
import "./styles/components/chat.css";
import "./styles/landing.css";
import "./styles/cobalt.css";
import "./styles/button.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
