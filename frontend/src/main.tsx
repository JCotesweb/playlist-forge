import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { bootstrapAuth } from "./features/auth/browserAuth";
import { App } from "./app/App";
import "./styles/base.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing root element.");
const { auth, result } = bootstrapAuth();
createRoot(root).render(
  <StrictMode>
    <App
      auth={auth}
      restoredDraft={result.draft}
      invalidCallback={!auth && Boolean(result.error)}
    />
  </StrictMode>,
);
