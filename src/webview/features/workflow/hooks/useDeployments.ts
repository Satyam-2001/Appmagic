import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DeploymentRecord } from "@webview/app/bridge";
import { useVSCodeBridge } from "@webview/app/providers";
import { useInitialDeployments } from "@webview/features/workflow/context/DeploymentsContext";

const DEPLOYMENTS_QUERY_KEY = ["repository-deployments"] as const;

type DownloadPayload = { artifactId: number; artifactName?: string };

type DeploymentsQueryResult = DeploymentRecord[];

export const useDeployments = () => {
  const bridge = useVSCodeBridge();
  const queryClient = useQueryClient();
  const initialDeployments = useInitialDeployments();
  const [error, setError] = useState<string | null>(null);
  const [downloadMessage, setDownloadMessage] = useState<string | null>(null);
  const [downloadingArtifactId, setDownloadingArtifactId] = useState<number | null>(null);

  useEffect(() => {
    const unsubscribeInitial = bridge.on("loadInitialData", (message) => {
      if (message.deployments) {
        queryClient.setQueryData(DEPLOYMENTS_QUERY_KEY, message.deployments);
      }
    });
    const unsubscribeLoaded = bridge.on("deploymentsLoaded", (message) => {
      queryClient.setQueryData(DEPLOYMENTS_QUERY_KEY, message.deployments);
      setError(null);
    });
    const unsubscribeDownloadComplete = bridge.on(
      "artifactDownloadComplete",
      (message) => {
        setDownloadingArtifactId(null);
        setDownloadMessage(`Downloaded to ${message.path}`);
      },
    );
    const unsubscribeDownloadFailed = bridge.on(
      "artifactDownloadFailed",
      (message) => {
        setDownloadingArtifactId(null);
        setError(message.error);
      },
    );

    return () => {
      unsubscribeInitial();
      unsubscribeLoaded();
      unsubscribeDownloadComplete();
      unsubscribeDownloadFailed();
    };
  }, [bridge, queryClient]);

  const deploymentsQuery = useQuery<DeploymentsQueryResult>({
    queryKey: DEPLOYMENTS_QUERY_KEY,
    queryFn: async () => {
      const response = await bridge.invoke({ command: "listDeployments" });
      if (response && response.command === "deploymentsLoaded") {
        return response.deployments;
      }
      throw new Error("Failed to load deployments");
    },
    initialData: initialDeployments,
  });

  const refresh = () => deploymentsQuery.refetch();

  const downloadArtifactMutation = useMutation({
    mutationKey: ["repository-deployments", "download"],
    mutationFn: async ({ artifactId, artifactName }: DownloadPayload) => {
      setDownloadingArtifactId(artifactId);
      setDownloadMessage(null);
      setError(null);
      bridge.postMessage({
        command: "downloadArtifact",
        artifactId,
        artifactName,
      });
    },
  });

  const isRefreshing = useMemo(
    () => deploymentsQuery.isRefetching || deploymentsQuery.isLoading,
    [deploymentsQuery.isRefetching, deploymentsQuery.isLoading],
  );

  return {
    deployments: deploymentsQuery.data ?? [],
    refresh,
    isLoading: deploymentsQuery.isLoading,
    isRefreshing,
    downloadArtifact: (payload: DownloadPayload) =>
      downloadArtifactMutation.mutateAsync(payload),
    isDownloading: downloadingArtifactId !== null,
    downloadingArtifactId,
    error,
    clearError: () => setError(null),
    downloadMessage,
    clearDownloadMessage: () => setDownloadMessage(null),
  };
};
