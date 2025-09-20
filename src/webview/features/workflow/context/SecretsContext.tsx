import { createContext, PropsWithChildren, useContext } from "react";
import { RepositorySecret } from "@webview/app/bridge";

const SecretsInitContext = createContext<RepositorySecret[] | undefined>(
  undefined,
);

export const SecretsInitProvider: React.FC<
  PropsWithChildren<{ secrets: RepositorySecret[] }>
> = ({ secrets, children }) => (
  <SecretsInitContext.Provider value={secrets}>
    {children}
  </SecretsInitContext.Provider>
);

export const useInitialSecrets = (): RepositorySecret[] => {
  const secrets = useContext(SecretsInitContext);
  return secrets ?? [];
};
