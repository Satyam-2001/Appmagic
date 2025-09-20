import { Box, Chip, FormControlLabel, Stack, Switch, TextField, Typography } from "@mui/material";
import { Controller, useFormContext } from "react-hook-form";
import { SectionCard } from "@webview/features/workflow/components/partials/SectionCard";
import { WorkflowConfigFormData } from "@webview/features/workflow/schema";

const platformBadges: Record<string, string> = {
  android: "Gradle",
  ios: "Xcode",
  web: "Web",
};

const platformOrder = ["android", "ios", "web"] as const;

type PlatformKey = typeof platformOrder[number];

export const PlatformStep: React.FC = () => {
  const { control, watch, setValue } = useFormContext<WorkflowConfigFormData>();
  const platforms = watch("platforms");

  const togglePlatform = (platform: PlatformKey, enabled: boolean) => {
    setValue(`platforms.${platform}.enabled`, enabled, { shouldDirty: true });
  };

  return (
    <Stack spacing={3}>
      <SectionCard
        eyebrow="Targets"
        title="Build platforms"
        description="Enable the surfaces Aapmagic should compile. Configure build flavours, schemes and packaging per platform."
      >
        <Box
          sx={{
            display: "grid",
            gap: { xs: 2.5, md: 3 },
            gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" },
          }}
        >
          {platformOrder.map((platformKey) => {
            const platform = platforms[platformKey];
            const label = platformKey === "ios"
              ? "iOS"
              : platformKey.charAt(0).toUpperCase() + platformKey.slice(1);

            return (
              <Stack key={platformKey} spacing={2.2} sx={{ p: 0.5 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={platform.enabled}
                      onChange={(event) => togglePlatform(platformKey, event.target.checked)}
                    />
                  }
                  label={
                    <Stack spacing={0.5}>
                      <Typography variant="subtitle1" fontWeight={600}>
                        {label}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {platform.enabled ? "Enabled" : "Disabled"}
                      </Typography>
                    </Stack>
                  }
                />

                <Chip
                  label={platformBadges[platformKey] || label}
                  size="small"
                  color="secondary"
                  sx={{ width: "fit-content" }}
                />

                {platformKey === "android" && (
                  <Stack spacing={1.5}>
                    <Controller
                      name="platforms.android.buildType"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Build type"
                          placeholder="release"
                          helperText="release or debug"
                        />
                      )}
                    />
                    <Controller
                      name="platforms.android.flavor"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Product flavor"
                          placeholder="production"
                          helperText="Optional Gradle flavor"
                        />
                      )}
                    />
                  </Stack>
                )}

                {platformKey === "ios" && (
                  <Stack spacing={1.5}>
                    <Controller
                      name="platforms.ios.scheme"
                      control={control}
                      render={({ field, fieldState }) => (
                        <TextField
                          {...field}
                          label="Xcode scheme"
                          placeholder="Runner"
                          error={Boolean(fieldState.error)}
                          helperText={fieldState.error?.message ?? "Matches the Xcode workspace scheme."}
                        />
                      )}
                    />
                    <Controller
                      name="platforms.ios.buildType"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Build type"
                          placeholder="release"
                          helperText="release or debug"
                        />
                      )}
                    />
                  </Stack>
                )}

                {platformKey === "web" && (
                  <Stack spacing={1.5}>
                    <Controller
                      name="platforms.web.baseHref"
                      control={control}
                      render={({ field, fieldState }) => (
                        <TextField
                          {...field}
                          label="Base HREF"
                          placeholder="/"
                          error={Boolean(fieldState.error)}
                          helperText={fieldState.error?.message ?? "GitHub Pages? Set to /repo-name/."}
                        />
                      )}
                    />
                  </Stack>
                )}
              </Stack>
            );
          })}
        </Box>
      </SectionCard>
    </Stack>
  );
};
