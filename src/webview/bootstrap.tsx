import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "@webview/app/App";
import { createVSCodeBridge, InitialWebviewState, VSCodeApi } from "@webview/app/bridge";

declare global {
  interface Window {
    vscodeApi: VSCodeApi;
    initialData?: InitialWebviewState;
  }
}

const container = document.getElementById("root");

if (!container) {
  throw new Error("Failed to locate root element for Aapmagic workflow UI");
}

const bridge = createVSCodeBridge(window.vscodeApi);
const initialState: InitialWebviewState = window.initialData ?? { templates: [], config: null };

const root = createRoot(container);
root.render(
  <React.StrictMode>
    <App bridge={bridge} initialState={initialState} />
  </React.StrictMode>
);
