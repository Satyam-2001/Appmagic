import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  AlertColor,
  Backdrop,
  Box,
  Button,
  Container,
  Dialog,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import FlagIcon from "@mui/icons-material/FlagRounded";
import DevicesIcon from "@mui/icons-material/DevicesOtherRounded";
import MemoryIcon from "@mui/icons-material/MemoryRounded";
import LockIcon from "@mui/icons-material/LockRounded";
import SparklesIcon from "@mui/icons-material/AutoAwesomeRounded";
import DetectIcon from "@mui/icons-material/AutoFixHighRounded";
import PreviewIcon from "@mui/icons-material/VisibilityRounded";
import SaveIcon from "@mui/icons-material/RocketLaunchRounded";
import CloseIcon from "@mui/icons-material/CloseRounded";
import { FormProvider } from "react-hook-form";
import { useVSCodeBridge } from "@webview/app/providers";
import {
  mergeWorkflowDefaults,
  useWorkflowForm,
} from "@webview/features/workflow/hooks/useWorkflowForm";
import { useWorkflowActions } from "@webview/features/workflow/hooks/useWorkflowActions";
import {
  StepRail,
  StepDescriptor,
} from "@webview/features/workflow/components/partials/StepRail";
import { TemplateCard } from "@webview/features/workflow/components/partials/TemplateCard";
import {
  BasicStep,
  PlatformStep,
  EnvironmentStep,
  SecretsStep,
  AdvancedStep,
} from "@webview/features/workflow/components/steps";
import {
  WorkflowConfigFormData,
  WorkflowTemplate,
} from "@webview/features/workflow/schema";
import {
  DetectedProject,
  RepositorySecret,
  DeploymentRecord,
} from "@webview/app/bridge";
import { SecretsInitProvider } from "@webview/features/workflow/context/SecretsContext";
import { DeploymentsInitProvider } from "@webview/features/workflow/context/DeploymentsContext";
import { DeploymentTimeline } from "@webview/features/workflow/components/partials/DeploymentTimeline";

interface WorkflowConfiguratorProps {
  initialTemplates: WorkflowTemplate[];
  initialConfig?: Partial<WorkflowConfigFormData> | null;
  initialSecrets: RepositorySecret[];
  initialDeployments: DeploymentRecord[];
}

interface NotificationState {
  severity: AlertColor;
  message: string;
}

type TabKey = "workflow" | "deployment" | "settings";

const steps: StepDescriptor[] = [
  {
    id: "basic",
    label: "Workflow",
    description: "Naming & triggers",
    icon: <FlagIcon fontSize="small" />,
  },
  {
    id: "platforms",
    label: "Platforms",
    description: "Android, iOS, web",
    icon: <DevicesIcon fontSize="small" />,
  },
  {
    id: "environment",
    label: "Environment",
    description: "Stacks & versions",
    icon: <MemoryIcon fontSize="small" />,
  },
  {
    id: "secrets",
    label: "Secrets",
    description: "Signing & tokens",
    icon: <LockIcon fontSize="small" />,
  },
  {
    id: "advanced",
    label: "Automation",
    description: "Artifacts & publishing",
    icon: <SparklesIcon fontSize="small" />,
  },
];

const stepComponents = [
  BasicStep,
  PlatformStep,
  EnvironmentStep,
  SecretsStep,
  AdvancedStep,
];

export const WorkflowConfigurator: React.FC<WorkflowConfiguratorProps> = ({
  initialTemplates,
  initialConfig,
  initialSecrets,
  initialDeployments,
}) => {
  const bridge = useVSCodeBridge();
  const form = useWorkflowForm(initialConfig);
  const { handleSubmit, reset, setValue } = form;

  const [templates, setTemplates] =
    useState<WorkflowTemplate[]>(initialTemplates);
  const [activeTab, setActiveTab] = useState<TabKey>("workflow");
  const [activeStep, setActiveStep] = useState(0);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(
    initialConfig?.name ?? null
  );
  const [previewYaml, setPreviewYaml] = useState<string | null>(null);
  const [notification, setNotification] = useState<NotificationState | null>(
    null
  );

  const { saveWorkflow, previewWorkflow, detectProject, loadTemplate } =
    useWorkflowActions();

  const isBusy = useMemo(
    () =>
      saveWorkflow.isPending ||
      previewWorkflow.isPending ||
      detectProject.isPending ||
      loadTemplate.isPending,
    [
      detectProject.isPending,
      loadTemplate.isPending,
      previewWorkflow.isPending,
      saveWorkflow.isPending,
    ]
  );

  useEffect(() => {
    return bridge.on("loadInitialData", (message) => {
      setTemplates(message.templates ?? []);
      if (message.config) {
        reset(mergeWorkflowDefaults(message.config));
      }
    });
  }, [bridge, reset]);

  useEffect(() => {
    const unsubscribeSuccess = bridge.on("workflowSaved", (message) => {
      setNotification({
        severity: "success",
        message: message.message ?? "Workflow saved",
      });
    });

    const unsubscribeError = bridge.on("workflowSaveFailed", (message) => {
      setNotification({ severity: "error", message: message.error });
    });

    return () => {
      unsubscribeSuccess();
      unsubscribeError();
    };
  }, [bridge]);

  const alignPlatforms = (platforms?: string[]) => {
    if (!platforms) {
      return;
    }
    const enabled = new Set(platforms);
    setValue("platforms.android.enabled", enabled.has("android"), {
      shouldDirty: true,
    });
    setValue("platforms.ios.enabled", enabled.has("ios"), {
      shouldDirty: true,
    });
    setValue("platforms.web.enabled", enabled.has("web"), {
      shouldDirty: true,
    });
  };

  const handleTemplateSelect = async (template: WorkflowTemplate) => {
    setSelectedTemplate(template.name);
    setValue("name", template.name, { shouldDirty: true });
    alignPlatforms(template.platforms);

    try {
      const loaded = await loadTemplate.mutateAsync(template.name);
      if (loaded?.name && loaded.name !== template.name) {
        setValue("name", loaded.name, { shouldDirty: true });
      }
      alignPlatforms(loaded?.platforms ?? template.platforms);
      setNotification({
        severity: "info",
        message: `${template.name} template applied`,
      });
    } catch (error) {
      setNotification({
        severity: "error",
        message:
          error instanceof Error ? error.message : "Failed to load template",
      });
    }
  };

  const applyDetectedProject = (project?: DetectedProject) => {
    if (!project) {
      return;
    }
    if (project.name) {
      setValue("name", project.name, { shouldDirty: true });
    }
    alignPlatforms(project.platforms);
    setNotification({
      severity: "success",
      message: "Project settings detected and applied",
    });
  };

  const onDetect = async () => {
    try {
      const project = await detectProject.mutateAsync();
      applyDetectedProject(project);
    } catch (error) {
      setNotification({
        severity: "error",
        message:
          error instanceof Error ? error.message : "Failed to detect project",
      });
    }
  };

  const onPreview = handleSubmit(async (values) => {
    try {
      const yaml = await previewWorkflow.mutateAsync(values);
      setPreviewYaml(yaml);
    } catch (error) {
      setNotification({
        severity: "error",
        message:
          error instanceof Error ? error.message : "Unable to generate preview",
      });
    }
  });

  const onSave = handleSubmit(async (values) => {
    try {
      const response = await saveWorkflow.mutateAsync(values);
      if (response && response.command === "workflowSaved") {
        setNotification({
          severity: "success",
          message: response.message ?? "Workflow saved successfully",
        });
      }
    } catch (error) {
      setNotification({
        severity: "error",
        message:
          error instanceof Error ? error.message : "Failed to save workflow",
      });
    }
  });

  const StepComponent = stepComponents[activeStep];
  const theme = useTheme();
  const isMdUp = useMediaQuery(theme.breakpoints.up("md"));

  return (
    <SecretsInitProvider secrets={initialSecrets}>
      <DeploymentsInitProvider deployments={initialDeployments}>
        <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 }, pb: 10 }}>
          <Stack spacing={5}>
            <Stack spacing={2} alignItems="flex-start">
              <Stack direction="row" spacing={1} alignItems="center">
                <SparklesIcon color="secondary" />
                <Typography variant="overline" sx={{ letterSpacing: "0.16em" }}>
                  Aapmagic for Flutter
                </Typography>
              </Stack>
              <Typography variant="h2" sx={{ maxWidth: 720 }}>
                Streamline your deployment
              </Typography>
              <Typography
                variant="body1"
                sx={{ color: "text.secondary", maxWidth: 640 }}
              >
                Configure GitHub Actions pipelines with an opinionated, minimal
                interface that keeps Flutter delivery simple, predictable, and
                fast.
              </Typography>
            </Stack>

            <Stack spacing={4}>
              <Tabs
                value={activeTab}
                onChange={(_, value) => setActiveTab(value as TabKey)}
                variant="scrollable"
                allowScrollButtonsMobile
                sx={{
                  borderBottom: (theme) => `1px solid ${theme.palette.divider}`,
                  "& .MuiTab-root": {
                    textTransform: "none",
                    fontWeight: 600,
                  },
                }}
              >
                <Tab label="Workflow" value="workflow" />
                <Tab label="Deployment" value="deployment" />
                <Tab label="Settings" value="settings" />
              </Tabs>

              {activeTab === "workflow" && (
                <FormProvider {...form}>
                  <Stack spacing={5}>
                    {isMdUp ? (
                      <Box
                        sx={{
                          display: "grid",
                          gap: { xs: 4, md: 6 },
                          gridTemplateColumns: { xs: "1fr", md: "320px 1fr" },
                          alignItems: "flex-start",
                        }}
                      >
                        <StepRail
                          steps={steps}
                          activeStep={activeStep}
                          onStepChange={setActiveStep}
                        />
                        <Stack spacing={3}>
                          <StepComponent />
                        </Stack>
                      </Box>
                    ) : (
                      <StepRail
                        steps={steps}
                        activeStep={activeStep}
                        onStepChange={setActiveStep}
                        disableSticky
                        renderAfterStep={(index) =>
                          index === activeStep ? (
                            <Box sx={{ mt: 1.5 }}>
                              <Stack spacing={3}>
                                <StepComponent />
                              </Stack>
                            </Box>
                          ) : null
                        }
                      />
                    )}

                    <Stack
                      direction={{ xs: "column", md: "row" }}
                      spacing={2}
                      alignItems={{ xs: "stretch", md: "center" }}
                      justifyContent="flex-end"
                      sx={{
                        border: "1px solid rgba(148,163,255,0.2)",
                        borderRadius: 3,
                        p: { xs: 2.5, md: 3 },
                        background:
                          "linear-gradient(120deg, rgba(99,102,241,0.18), rgba(34,211,238,0.16))",
                        boxShadow: "0 18px 40px rgba(8,10,20,0.32)",
                      }}
                    >
                      <Button
                        variant="outlined"
                        color="inherit"
                        startIcon={<DetectIcon />}
                        onClick={onDetect}
                        disabled={isBusy}
                      >
                        Auto-detect project
                      </Button>
                      <Button
                        variant="outlined"
                        startIcon={<PreviewIcon />}
                        onClick={onPreview}
                        disabled={isBusy}
                      >
                        Preview YAML
                      </Button>
                      <Button
                        variant="contained"
                        startIcon={<SaveIcon />}
                        onClick={onSave}
                        disabled={isBusy}
                      >
                        Save & deploy
                      </Button>
                    </Stack>
                  </Stack>
                </FormProvider>
              )}

              {activeTab === "deployment" && (
                <Stack spacing={3}>
                  <DeploymentTimeline />
                </Stack>
              )}

              {activeTab === "settings" && (
                <Stack spacing={2.5}>
                  <Typography variant="subtitle1" fontWeight={600}>
                    Start from a template
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ color: "text.secondary", maxWidth: 520 }}
                  >
                    Apply a curated template to prefill your workflow and tweak
                    the details later.
                  </Typography>
                  <Grid container spacing={{ xs: 2, md: 3 }}>
                    {templates.map((template) => (
                      <Grid key={template.name} size={{ xs: 12, sm: 6, md: 4 }}>
                        <TemplateCard
                          template={template}
                          selected={selectedTemplate === template.name}
                          onSelect={handleTemplateSelect}
                        />
                      </Grid>
                    ))}
                  </Grid>
                </Stack>
              )}
            </Stack>
          </Stack>

          <Backdrop
            open={isBusy}
            sx={{ color: "#fff", zIndex: (theme) => theme.zIndex.drawer + 1 }}
          >
            <Stack spacing={2} alignItems="center">
              <SparklesIcon fontSize="large" />
              <Typography variant="body2">Working magic.</Typography>
            </Stack>
          </Backdrop>

          <Snackbar
            open={Boolean(notification)}
            autoHideDuration={4000}
            onClose={() => setNotification(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
          >
            {notification ? (
              <Alert
                severity={notification.severity}
                variant="filled"
                onClose={() => setNotification(null)}
                sx={{ minWidth: 280 }}
              >
                {notification.message}
              </Alert>
            ) : undefined}
          </Snackbar>

          <Dialog
            open={Boolean(previewYaml)}
            onClose={() => setPreviewYaml(null)}
            maxWidth="md"
            fullWidth
            PaperProps={{
              sx: {
                backgroundColor: "rgba(9,12,22,0.95)",
                border: "1px solid rgba(148,163,255,0.25)",
                borderRadius: 3,
              },
            }}
          >
            <DialogTitle
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Typography variant="h6">Generated workflow</Typography>
              <IconButton onClick={() => setPreviewYaml(null)}>
                <CloseIcon />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Box
                component="pre"
                sx={{
                  fontFamily: "Source Code Pro, monospace",
                  fontSize: "0.85rem",
                  whiteSpace: "pre-wrap",
                  backgroundColor: "rgba(255,255,255,0.04)",
                  borderRadius: 2,
                  p: 3,
                  maxHeight: 480,
                  overflow: "auto",
                }}
              >
                {previewYaml}
              </Box>
            </DialogContent>
          </Dialog>
        </Container>
      </DeploymentsInitProvider>
    </SecretsInitProvider>
  );
};
