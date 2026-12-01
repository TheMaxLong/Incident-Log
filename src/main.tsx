import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { seedHub } from "./lib/archiveNotes";

seedHub();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
