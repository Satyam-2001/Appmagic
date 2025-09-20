import { Box, FormControlLabel, Stack, Switch, TextField, Typography } from "@mui/material";
import CloudIcon from "@mui/icons-material/CloudUploadOutlined";
import CheckIcon from "@mui/icons-material/TaskAltRounded";
import { Controller, useFormContext } from "react-hook-form";
import { SectionCard } from "@webview/features/workflow/components/partials/SectionCard";
import { WorkflowConfigFormData } from "@webview/features/workflow/schema";

export const AdvancedStep: React.FC = () => {
  const { control, watch, setValue } = useFormContext<WorkflowConfigFormData>();
  const artifactsEnabled = watch("artifacts.enabled");
  const runTests = Boolean(watch("postBuild.testCommand"));

  return (
    <Stack spacing={3}>
      <SectionCard
        eyebrow="Artifacts"
        title="Build outputs"
        description="Ship installers straight from the workflow or collect them for downstream pipelines."
        action={<CloudIcon color="primary" />}
      >
        <Stack spacing={2}>
          <FormControlLabel
            control={
              <Controller
                name="artifacts.enabled"
                control={control}
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onChange={(event) => field.onChange(event.target.checked)}
                  />
                )}
              />
            }
            label="Upload artifacts to GitHub"
          />
          <Typography variant="body2" color="text.secondary">
            When enabled, Aapmagic uploads build outputs so your team can download or distribute them quickly.
          </Typography>
          {artifactsEnabled && (
            <Controller
              name="artifacts.retention"
              control={control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  type="number"
                  label="Retention in days"
                  inputProps={{ min: 1, max: 90 }}
                  error={Boolean(fieldState.error)}
                  helperText={fieldState.error?.message ?? "Defaults to 7 days."}
                />
              )}
            />
          )}
        </Stack>
      </SectionCard>

      <SectionCard
        eyebrow="Post build"
        title="Quality gates"
        description="Run automated tests, deployment commands, and optionally trigger store publishing."
        action={<CheckIcon color="secondary" />}
      >
        <Box
          sx={{
            display: "grid",
            gap: { xs: 3, md: 4 },
            gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
          }}
        >
          <Stack spacing={1.8}>
            <FormControlLabel
              control={
                <Switch
                  checked={runTests}
                  onChange={(event) =>
                    setValue("postBuild.testCommand", event.target.checked ? "flutter test" : undefined, {
                      shouldDirty: true,
                    })
                  }
                />
              }
              label="Run tests before packaging"
            />
            {runTests && (
              <Controller
                name="postBuild.testCommand"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Test command"
                    placeholder="flutter test"
                    helperText="Executed prior to artifact creation."
                  />
                )}
              />
            )}
          </Stack>

          <Stack spacing={1.8}>
            <Controller
              name="postBuild.deployCommand"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Deploy command"
                  placeholder="fastlane deploy"
                  helperText="Optional script for distributing builds or notifying teams."
                />
              )}
            />
            <FormControlLabel
              control={
                <Controller
                  name="postBuild.publishToStores"
                  control={control}
                  render={({ field }) => (
                    <Switch
                      checked={field.value ?? false}
                      onChange={(event) => field.onChange(event.target.checked)}
                    />
                  )}
                />
              }
              label="Include store publishing placeholders"
            />
            <Typography variant="body2" color="text.secondary">
              When enabled, the generated YAML includes commented blocks for App Store Connect and Google Play publishing.
            </Typography>
          </Stack>
        </Box>
      </SectionCard>
    </Stack>
  );
};
