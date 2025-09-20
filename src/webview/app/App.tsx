import { useEffect, useState } from "react";
import { AppProviders, VSCodeBridgeProvider } from "@webview/app/providers";
import { InitialWebviewState, VSCodeBridge } from "@webview/app/bridge";
import { WorkflowConfigurator } from "@webview/features/workflow";
import { ThemeMode } from "@webview/app/theme";

type ThemeInfo = {
  mode: ThemeMode;
  themeId: string;
};

const extractThemeInfo = (): ThemeInfo => {
  const body = document.body;
  const classList = Array.from(body.classList);

  const isLightTheme = classList.some((cls) =>
    ["vscode-light", "vscode-high-contrast-light"].includes(cls),
  );

  const mode: ThemeMode = isLightTheme ? "light" : "dark";
  const classNames = classList.join(" ").trim();
  const themeId =
    body.getAttribute("data-vscode-theme-id") ??
    body.getAttribute("data-vscode-theme-kind") ??
    (classNames.length ? classNames : undefined) ??
    mode;

  return { mode, themeId };
};

const useVsCodeTheme = (): ThemeInfo => {
  const [theme, setTheme] = useState<ThemeInfo>(() => extractThemeInfo());

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setTheme(extractThemeInfo());
    });

    observer.observe(document.body, {
      attributes: true,
      attributeFilter: [
        "class",
        "data-vscode-theme-id",
        "data-vscode-theme-kind",
      ],
    });

    return () => observer.disconnect();
  }, []);

  return theme;
};

interface AppProps {
  bridge: VSCodeBridge;
  initialState: InitialWebviewState;
}

export const App: React.FC<AppProps> = ({ bridge, initialState }) => {
  const { mode, themeId } = useVsCodeTheme();

  return (
    <VSCodeBridgeProvider bridge={bridge}>
      <AppProviders mode={mode} themeKey={themeId}>
        <WorkflowConfigurator
          initialTemplates={initialState.templates ?? []}
          initialConfig={initialState.config ?? null}
          initialSecrets={initialState.secrets ?? []}
          initialDeployments={initialState.deployments ?? []}
        />
      </AppProviders>
    </VSCodeBridgeProvider>
  );
};
