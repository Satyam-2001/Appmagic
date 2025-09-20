import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useVSCodeBridge } from "@webview/app/providers";
import { RepositorySecret } from "@webview/app/bridge";
import { useInitialSecrets } from "@webview/features/workflow/context/SecretsContext";

const SECRETS_QUERY_KEY = ["repository-secrets"] as const;

type SecretPayload = { name: string; value: string };

type SecretsQueryResult = RepositorySecret[];

export const useSecretsManager = () => {
  const bridge = useVSCodeBridge();
  const queryClient = useQueryClient();
  const initialSecrets = useInitialSecrets();
  const [lastError, setLastError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribeInitial = bridge.on("loadInitialData", (message) => {
      if (message.secrets) {
        queryClient.setQueryData(SECRETS_QUERY_KEY, message.secrets);
      }
    });
    const unsubscribeLoaded = bridge.on("secretsLoaded", (message) => {
      queryClient.setQueryData(SECRETS_QUERY_KEY, message.secrets);
    });
    const unsubscribeUpdated = bridge.on("secretsUpdated", (message) => {
      queryClient.setQueryData(SECRETS_QUERY_KEY, message.secrets);
    });
    const unsubscribeError = bridge.on("secretOperationFailed", (message) => {
      setLastError(message.error);
    });
    return () => {
      unsubscribeInitial();
      unsubscribeLoaded();
      unsubscribeUpdated();
      unsubscribeError();
    };
  }, [bridge, queryClient]);

  const secretsQuery = useQuery<SecretsQueryResult>({
    queryKey: SECRETS_QUERY_KEY,
    queryFn: async () => {
      const response = await bridge.invoke({ command: "listSecrets" });
      if (response && response.command === "secretsLoaded") {
        return response.secrets;
      }
      throw new Error("Failed to load repository secrets");
    },
    initialData: initialSecrets,
  });

  const handleSuccess = (secrets: RepositorySecret[]) => {
    queryClient.setQueryData(SECRETS_QUERY_KEY, secrets);
    setLastError(null);
    return secrets;
  };

  const createSecret = useMutation({
    mutationKey: ["repository-secrets", "create"],
    mutationFn: async ({ name, value }: SecretPayload) => {
      const response = await bridge.invoke({
        command: "createSecret",
        secret: { name, value },
      });
      if (response && response.command === "secretsUpdated") {
        return response.secrets;
      }
      throw new Error("Secret creation did not complete");
    },
    onSuccess: handleSuccess,
  });

  const updateSecret = useMutation({
    mutationKey: ["repository-secrets", "update"],
    mutationFn: async ({ name, value }: SecretPayload) => {
      const response = await bridge.invoke({
        command: "updateSecret",
        secret: { name, value },
      });
      if (response && response.command === "secretsUpdated") {
        return response.secrets;
      }
      throw new Error("Secret update did not complete");
    },
    onSuccess: handleSuccess,
  });

  const deleteSecretMutation = useMutation({
    mutationKey: ["repository-secrets", "delete"],
    mutationFn: async (secretName: string) => {
      const response = await bridge.invoke({
        command: "deleteSecret",
        secretName,
      });
      if (response && response.command === "secretsUpdated") {
        return response.secrets;
      }
      throw new Error("Secret deletion did not complete");
    },
    onSuccess: handleSuccess,
  });

  const isSaving = useMemo(
    () => createSecret.isPending || updateSecret.isPending,
    [createSecret.isPending, updateSecret.isPending],
  );

  return {
    secrets: secretsQuery.data ?? [],
    isLoading: secretsQuery.isLoading,
    refresh: () => secretsQuery.refetch(),
    createSecret: (payload: SecretPayload) => createSecret.mutateAsync(payload),
    updateSecret: (payload: SecretPayload) => updateSecret.mutateAsync(payload),
    deleteSecret: (name: string) => deleteSecretMutation.mutateAsync(name),
    isSaving,
    isDeleting: deleteSecretMutation.isPending,
    error: lastError,
    clearError: () => setLastError(null),
  };
};
