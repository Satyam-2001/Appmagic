import { useMemo } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/RefreshRounded";
import DownloadIcon from "@mui/icons-material/DownloadRounded";
import CheckCircleIcon from "@mui/icons-material/CheckCircleRounded";
import ErrorIcon from "@mui/icons-material/ErrorRounded";
import ScheduleIcon from "@mui/icons-material/QueryBuilderRounded";
import InfoIcon from "@mui/icons-material/InfoRounded";
import { SectionCard } from "@webview/features/workflow/components/partials/SectionCard";
import { useDeployments } from "@webview/features/workflow/hooks/useDeployments";
import { DeploymentRecord, DeploymentArtifact } from "@webview/app/bridge";

const formatBytes = (bytes: number): string => {
  if (!bytes || bytes <= 0) {
    return "Unknown size";
  }
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
};

const formatRelativeTime = (value: string): string => {
  const target = new Date(value);
  if (Number.isNaN(target.getTime())) {
    return value;
  }
  const now = new Date();
  const diffMs = now.getTime() - target.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) {
    return "Just now";
  }
  if (diffMins < 60) {
    return `${diffMins} minutes ago`;
  }
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) {
    return `${diffHours} hours ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
};

const highlightArtifacts = (
  artifacts: DeploymentArtifact[],
): DeploymentArtifact[] =>
  artifacts.filter((artifact) => {
    const name = artifact.name.toLowerCase();
    return name.includes("apk") || name.includes("ipa") || name.includes("aab");
  });

const statusVisuals = (deployment: DeploymentRecord) => {
  const { status, conclusion } = deployment;
  if (status === "completed") {
    if (conclusion === "success") {
      return {
        label: "Success",
        color: "success",
        icon: <CheckCircleIcon fontSize="small" />,
      };
    }
    if (conclusion === "failure") {
      return {
        label: "Failed",
        color: "error",
        icon: <ErrorIcon fontSize="small" />,
      };
    }
    return {
      label: conclusion ?? "Completed",
      color: "default",
      icon: <InfoIcon fontSize="small" />,
    };
  }
  if (status === "in_progress" || status === "queued") {
    return {
      label: status === "queued" ? "Queued" : "In progress",
      color: "info",
      icon: <ScheduleIcon fontSize="small" />,
    };
  }
  return {
    label: status,
    color: "default",
    icon: <InfoIcon fontSize="small" />,
  };
};

export const DeploymentTimeline: React.FC = () => {
  const {
    deployments,
    refresh,
    isRefreshing,
    downloadArtifact,
    isDownloading,
    downloadingArtifactId,
    error,
    clearError,
    downloadMessage,
    clearDownloadMessage,
  } = useDeployments();

  const hasDeployments = deployments.length > 0;

  const records = useMemo(() => deployments.slice(0, 8), [deployments]);

  return (
    <SectionCard
      eyebrow="Deployments"
      title="Recent build outputs"
      description="Review the latest workflow runs and grab APK, AAB, or IPA bundles without leaving VS Code."
      action={
        <Tooltip title="Refresh deployments">
          <span>
            <IconButton onClick={() => refresh()} disabled={isRefreshing}>
              {isRefreshing ? <CircularProgress size={20} /> : <RefreshIcon />}
            </IconButton>
          </span>
        </Tooltip>
      }
    >
      <Stack spacing={2.5}>
        {error && (
          <Alert severity="error" onClose={clearError}>
            {error}
          </Alert>
        )}
        {downloadMessage && (
          <Alert severity="success" onClose={clearDownloadMessage}>
            {downloadMessage}
          </Alert>
        )}

        {!hasDeployments ? (
          <Typography variant="body2" color="text.secondary">
            No deployments detected yet. Run a workflow to see downloadable
            artifacts here.
          </Typography>
        ) : (
          <Stack spacing={2}>
            {records.map((deployment) => {
              const visuals = statusVisuals(deployment);
              const primaryArtifacts = highlightArtifacts(deployment.artifacts);
              const artifactGroups =
                primaryArtifacts.length > 0
                  ? primaryArtifacts
                  : deployment.artifacts;
              const secondaryArtifacts = deployment.artifacts.filter(
                (artifact) => !artifactGroups.includes(artifact),
              );
              const primaryArtifact =
                artifactGroups[0] ?? deployment.artifacts[0];
              const primaryDownloadInProgress =
                primaryArtifact?.id === downloadingArtifactId;

              return (
                <Box
                  key={deployment.runId}
                  sx={{
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 3,
                    p: 2.5,
                    backgroundColor: "background.paper",
                    backdropFilter: "blur(8px)",
                  }}
                >
                  <Stack spacing={1.5}>
                    <Stack
                      direction={{ xs: "column", md: "row" }}
                      spacing={1.5}
                      alignItems={{ xs: "flex-start", md: "center" }}
                      justifyContent="space-between"
                    >
                      <Stack spacing={0.5}>
                        <Typography variant="subtitle1" fontWeight={600}>
                          {deployment.name}
                        </Typography>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Chip
                            icon={visuals.icon}
                            label={visuals.label}
                            color={visuals.color as any}
                            size="small"
                          />
                          {deployment.branch && (
                            <Chip
                              label={deployment.branch}
                              size="small"
                              variant="outlined"
                              sx={{ fontFamily: "monospace" }}
                            />
                          )}
                          {deployment.event && (
                            <Chip
                              label={deployment.event}
                              size="small"
                              variant="outlined"
                            />
                          )}
                          <Typography variant="caption" color="text.secondary">
                            {formatRelativeTime(deployment.updatedAt)}
                          </Typography>
                        </Stack>
                      </Stack>
                      <Button
                        variant="outlined"
                        size="small"
                        onClick={() => {
                          if (!primaryArtifact) {
                            return;
                          }
                          void downloadArtifact({
                            artifactId: primaryArtifact.id,
                            artifactName: primaryArtifact.name,
                          });
                        }}
                        disabled={
                          isDownloading || deployment.artifacts.length === 0
                        }
                        startIcon={
                          primaryDownloadInProgress ? (
                            <CircularProgress size={16} />
                          ) : (
                            <DownloadIcon />
                          )
                        }
                      >
                        {primaryDownloadInProgress
                          ? "Downloading"
                          : "Quick download"}
                      </Button>
                    </Stack>

                    <Stack spacing={1.5}>
                      {artifactGroups.length === 0 ? (
                        <Typography variant="body2" color="text.secondary">
                          No downloadable artifacts were published for this run.
                        </Typography>
                      ) : (
                        <Stack
                          direction="row"
                          spacing={1}
                          flexWrap="wrap"
                          useFlexGap
                        >
                          {artifactGroups.map((artifact) => (
                            <Tooltip
                              key={artifact.id}
                              title={`Expires ${
                                artifact.expiresAt
                                  ? formatRelativeTime(artifact.expiresAt)
                                  : "soon"
                              }`}
                            >
                              <Button
                                variant="contained"
                                color="secondary"
                                size="small"
                                onClick={() =>
                                  void downloadArtifact({
                                    artifactId: artifact.id,
                                    artifactName: artifact.name,
                                  })
                                }
                                startIcon={
                                  downloadingArtifactId === artifact.id ? (
                                    <CircularProgress size={16} color="inherit" />
                                  ) : (
                                    <DownloadIcon fontSize="small" />
                                  )
                                }
                                disabled={isDownloading}
                              >
                                {`${artifact.name} | ${formatBytes(artifact.sizeInBytes)}`}
                              </Button>
                            </Tooltip>
                          ))}
                        </Stack>
                      )}

                      {secondaryArtifacts.length > 0 && (
                        <Stack spacing={0.5}>
                          <Typography variant="caption" color="text.secondary">
                            Additional artifacts
                          </Typography>
                          <Stack
                            direction="row"
                            spacing={1}
                            flexWrap="wrap"
                            useFlexGap
                          >
                            {secondaryArtifacts.map((artifact) => (
                              <Chip
                                key={artifact.id}
                                label={`${artifact.name} | ${formatBytes(artifact.sizeInBytes)}`}
                                onClick={() =>
                                  void downloadArtifact({
                                    artifactId: artifact.id,
                                    artifactName: artifact.name,
                                  })
                                }
                                icon={
                                  downloadingArtifactId === artifact.id ? (
                                    <CircularProgress size={14} color="inherit" />
                                  ) : (
                                    <DownloadIcon fontSize="small" />
                                  )
                                }
                                variant="outlined"
                                clickable={!isDownloading}
                              />
                            ))}
                          </Stack>
                        </Stack>
                      )}
                    </Stack>
                  </Stack>
                </Box>
              );
            })}
          </Stack>
        )}
      </Stack>
    </SectionCard>
  );
};
