import { MenuItem, Stack, TextField, Typography } from "@mui/material";
import { Controller, useFormContext } from "react-hook-form";
import { SectionCard } from "@webview/features/workflow/components/partials/SectionCard";
import { WorkflowConfigFormData } from "@webview/features/workflow/schema";

const flutterChannels = ["stable", "beta", "dev", "3.16.0", "3.13.0"];
const javaVersions = ["11", "17", "21"];
const nodeVersions = ["18", "20", "21"];

export const EnvironmentStep: React.FC = () => {
  const { control } = useFormContext<WorkflowConfigFormData>();

  return (
    <SectionCard
      eyebrow="Stacks"
      title="Runtime environment"
      description="Choose versions for Flutter, Java and Node that Aapmagic provisions during builds."
    >
      <Stack spacing={2.5}>
        <Controller
          name="environment.flutterVersion"
          control={control}
          render={({ field }) => (
            <TextField {...field} select label="Flutter channel">
              {flutterChannels.map((version) => (
                <MenuItem key={version} value={version}>
                  <Typography variant="body2" fontWeight={500}>
                    {version}
                  </Typography>
                </MenuItem>
              ))}
            </TextField>
          )}
        />
        <Controller
          name="environment.javaVersion"
          control={control}
          render={({ field }) => (
            <TextField {...field} select label="Java runtime">
              {javaVersions.map((version) => (
                <MenuItem key={version} value={version}>
                  JDK {version}
                </MenuItem>
              ))}
            </TextField>
          )}
        />
        <Controller
          name="environment.nodeVersion"
          control={control}
          render={({ field }) => (
            <TextField {...field} select label="Node.js">
              {nodeVersions.map((version) => (
                <MenuItem key={version} value={version}>
                  Node {version}
                </MenuItem>
              ))}
            </TextField>
          )}
        />
      </Stack>
    </SectionCard>
  );
};

