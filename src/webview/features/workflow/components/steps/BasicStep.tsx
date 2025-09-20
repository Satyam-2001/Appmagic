import { Box, Chip, FormControlLabel, Stack, Switch, TextField, Typography } from "@mui/material";
import { Controller, useFormContext } from "react-hook-form";
import { SectionCard } from "@webview/features/workflow/components/partials/SectionCard";
import { WorkflowConfigFormData } from "@webview/features/workflow/schema";

const DEFAULT_BRANCHES = ["main", "develop"] as const;

export const BasicStep: React.FC = () => {
  const { control, watch, setValue } = useFormContext<WorkflowConfigFormData>();

  const pushEnabled = Boolean(watch("triggers.push"));
  const prEnabled = Boolean(watch("triggers.pull_request"));
  const manualEnabled = Boolean(watch("triggers.workflow_dispatch"));
  const schedule = watch("triggers.schedule") ?? [];

  const pushBranches = watch("triggers.push.branches") ?? [...DEFAULT_BRANCHES];
  const pushTags = watch("triggers.push.tags") ?? [];

  const handleTriggerToggle = (
    trigger: "push" | "pull_request" | "workflow_dispatch",
    enabled: boolean,
  ) => {
    if (trigger === "workflow_dispatch") {
      setValue("triggers.workflow_dispatch", enabled ? {} : undefined, { shouldDirty: true });
      return;
    }

    if (trigger === "push") {
      const branches = pushBranches.length ? pushBranches : [...DEFAULT_BRANCHES];
      setValue(
        "triggers.push",
        enabled ? { branches, tags: pushTags } : undefined,
        { shouldDirty: true },
      );
      return;
    }

    const pullBranches = watch("triggers.pull_request.branches") ?? pushBranches ?? [...DEFAULT_BRANCHES];
    setValue("triggers.pull_request", enabled ? { branches: pullBranches } : undefined, { shouldDirty: true });
  };

  const handleBranchUpdate = (value: string) => {
    const branches = value
      .split(",")
      .map((branch) => branch.trim())
      .filter(Boolean);

    if (pushEnabled) {
      setValue("triggers.push.branches", branches, { shouldDirty: true });
    }
    if (prEnabled) {
      setValue("triggers.pull_request.branches", branches, { shouldDirty: true });
    }
  };

  const handleTagUpdate = (value: string) => {
    const tags = value
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);

    setValue("triggers.push.tags", tags, { shouldDirty: true });
  };

  return (
    <Stack spacing={3}>
      <SectionCard
        eyebrow="Essentials"
        title="Workflow identity"
        description="Name your pipeline and control which branches initiate builds. The defaults cover most team flows."
      >
        <Stack spacing={2.5}>
          <Controller
            name="name"
            control={control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label="Workflow name"
                fullWidth
                error={Boolean(fieldState.error)}
                helperText={
                  fieldState.error?.message ??
                  "Displayed in GitHub Actions and Aapmagic dashboards."
                }
              />
            )}
          />
          <Controller
            name="triggers.push.branches"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Primary branches"
                placeholder="main, develop"
                fullWidth
                value={field.value?.join(", ") ?? DEFAULT_BRANCHES.join(", ")}
                onChange={(event) => handleBranchUpdate(event.target.value)}
                helperText="Comma-separated list. Applied to both push and pull request triggers."
              />
            )}
          />
          <Controller
            name="triggers.push.tags"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Tag patterns"
                placeholder="v*, release/*"
                fullWidth
                disabled={!pushEnabled}
                value={field.value?.join(", ") ?? ""}
                onChange={(event) => handleTagUpdate(event.target.value)}
                helperText="Optional. Comma-separated tag filters (supports globbing such as v*)."
              />
            )}
          />
        </Stack>
      </SectionCard>

      <SectionCard
        eyebrow="Automation"
        title="Trigger events"
        description="Toggle which GitHub events will execute the workflow. Branch filters are shared between push and pull requests."
      >
        <Box
          sx={{
            display: "grid",
            gap: { xs: 2, md: 2.5 },
            gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
          }}
        >
          <Box>
            <FormControlLabel
              control={
                <Switch
                  checked={pushEnabled}
                  onChange={(event) => handleTriggerToggle("push", event.target.checked)}
                />
              }
              label={
                <Stack spacing={0.5}>
                  <Typography variant="subtitle1" fontWeight={600}>
                    Push to repository
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Run for any pushed commit on selected branches or tag patterns.
                  </Typography>
                </Stack>
              }
            />
          </Box>
          <Box>
            <FormControlLabel
              control={
                <Switch
                  checked={prEnabled}
                  onChange={(event) => handleTriggerToggle("pull_request", event.target.checked)}
                />
              }
              label={
                <Stack spacing={0.5}>
                  <Typography variant="subtitle1" fontWeight={600}>
                    Pull request reviews
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Validate merges before they reach protected branches.
                  </Typography>
                </Stack>
              }
            />
          </Box>
          <Box>
            <FormControlLabel
              control={
                <Switch
                  checked={manualEnabled}
                  onChange={(event) => handleTriggerToggle("workflow_dispatch", event.target.checked)}
                />
              }
              label={
                <Stack spacing={0.5}>
                  <Typography variant="subtitle1" fontWeight={600}>
                    Manual launch
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Trigger on-demand from the GitHub Actions UI.
                  </Typography>
                </Stack>
              }
            />
          </Box>
          <Box>
            <Stack spacing={1}>
              <Typography variant="subtitle1" fontWeight={600}>
                Scheduled runs
              </Typography>
              {schedule.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Add CRON expressions in the YAML after saving if you need a timed cadence.
                </Typography>
              ) : (
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {schedule.map((entry, index) => (
                    <Chip key={index} label={entry.cron} size="small" color="secondary" />
                  ))}
                </Stack>
              )}
            </Stack>
          </Box>
        </Box>
      </SectionCard>
    </Stack>
  );
};
