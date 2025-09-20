import { createContext, useContext } from "react";
import { VSCodeBridge } from "@webview/app/bridge";

const VSCodeBridgeContext = createContext<VSCodeBridge | null>(null);

export const VSCodeBridgeProvider: React.FC<
  React.PropsWithChildren<{ bridge: VSCodeBridge }>
> = ({ bridge, children }) => (
  <VSCodeBridgeContext.Provider value={bridge}>{children}</VSCodeBridgeContext.Provider>
);

export const useVSCodeBridge = (): VSCodeBridge => {
  const bridge = useContext(VSCodeBridgeContext);
  if (!bridge) {
    throw new Error("VSCodeBridge is not available in this component tree.");
  }
  return bridge;
};
