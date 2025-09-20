import { createContext, PropsWithChildren, useContext } from "react";
import { DeploymentRecord } from "@webview/app/bridge";

const DeploymentsInitContext = createContext<DeploymentRecord[] | undefined>(
  undefined,
);

export const DeploymentsInitProvider: React.FC<
  PropsWithChildren<{ deployments: DeploymentRecord[] }>
> = ({ deployments, children }) => (
  <DeploymentsInitContext.Provider value={deployments}>
    {children}
  </DeploymentsInitContext.Provider>
);

export const useInitialDeployments = (): DeploymentRecord[] => {
  const deployments = useContext(DeploymentsInitContext);
  return deployments ?? [];
};
