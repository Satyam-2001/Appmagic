import React, { useEffect } from "react";
import { AppProviders, VSCodeBridgeProvider } from "@webview/app/providers";
import { createVSCodeBridge, VSCodeApi } from "@webview/app/bridge";
import { WorkflowConfigurator } from "@webview/features/workflow";
import { DEFAULT_WORKFLOW_VALUES } from "@webview/features/workflow/schema";

const mockApi: VSCodeApi = {
  postMessage: () => {},
  getState: () => null,
  setState: () => {},
};

const bridge = createVSCodeBridge(mockApi);

const templates = [
  {
    name: "Flutter Full Stack",
    description: "Android, iOS, and web with artifacts",
    platforms: ["android", "ios", "web"],
  },
  {
    name: "Flutter Mobile",
    description: "Mobile platforms with play/app store",
    platforms: ["android", "ios"],
  },
];

export const ExampleUsage: React.FC = () => {
  useEffect(() => () => bridge.dispose(), []);

  return (
    <VSCodeBridgeProvider bridge={bridge}>
      <AppProviders mode="dark" themeKey="example-dark">
        <WorkflowConfigurator
          initialTemplates={templates}
          initialConfig={{
            ...DEFAULT_WORKFLOW_VALUES,
            name: "My Flutter App CI/CD",
          }}
          initialSecrets={[]}
          initialDeployments={[]}
        />
      </AppProviders>
    </VSCodeBridgeProvider>
  );
};
