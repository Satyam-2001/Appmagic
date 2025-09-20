import { useMemo, useState } from "react";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/DeleteOutlineRounded";
import AddIcon from "@mui/icons-material/AddRounded";
import EditIcon from "@mui/icons-material/EditRounded";
import RefreshIcon from "@mui/icons-material/RefreshRounded";
import { Controller, useFormContext } from "react-hook-form";
import { SectionCard } from "@webview/features/workflow/components/partials/SectionCard";
import { WorkflowConfigFormData } from "@webview/features/workflow/schema";
import { useSecretsManager } from "@webview/features/workflow/hooks/useSecretsManager";

interface SecretDescriptor {
  name: string;
  description: string;
}

const formatTimestamp = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const SecretsStep: React.FC = () => {
  const { control, watch, setValue } = useFormContext<WorkflowConfigFormData>();
  const configuredSecrets = watch("secrets") ?? [];
  const [customSecretName, setCustomSecretName] = useState("");
  const [formState, setFormState] = useState<{
    mode: "create" | "update";
    name: string;
    value: string;
  }>({ mode: "create", name: "", value: "" });

  const {
    secrets,
    isLoading,
    refresh,
    createSecret,
    updateSecret,
    deleteSecret,
    isSaving,
    isDeleting,
    error,
    clearError,
  } = useSecretsManager();

  const androidEnabled = watch("platforms.android.enabled");
  const iosEnabled = watch("platforms.ios.enabled");

  const recommendedSecrets = useMemo<SecretDescriptor[]>(() => {
    const items: SecretDescriptor[] = [];
    if (androidEnabled) {
      items.push(
        {
          name: "ANDROID_KEYSTORE",
          description: "Base64 encoded Android keystore",
        },
        {
          name: "ANDROID_KEYSTORE_PASSWORD",
          description: "Password for the keystore",
        },
        { name: "ANDROID_KEY_ALIAS", description: "Signing key alias" },
        { name: "ANDROID_KEY_PASSWORD", description: "Signing key password" },
      );
    }
    if (iosEnabled) {
      items.push(
        {
          name: "IOS_CERTIFICATE",
          description: "Base64 encoded .p12 distribution certificate",
        },
        {
          name: "IOS_PROVISIONING_PROFILE",
          description: "Provisioning profile (Base64)",
        },
        {
          name: "IOS_CERTIFICATE_PASSWORD",
          description: "Certificate password",
        },
      );
    }
    return items;
  }, [androidEnabled, iosEnabled]);

  const resetForm = () => {
    setFormState({ mode: "create", name: "", value: "" });
  };

  const ensureSecretTracked = (name: string) => {
    const normalized = name.trim().toUpperCase();
    if (!normalized) {
      return;
    }
    if (!configuredSecrets.includes(normalized)) {
      setValue("secrets", [...configuredSecrets, normalized], {
        shouldDirty: true,
      });
    }
  };

  const handleSecretSubmit = async () => {
    const name = formState.name.trim().toUpperCase();
    const value = formState.value;
    if (!name || !value) {
      return;
    }
    try {
      if (formState.mode === "create") {
        await createSecret({ name, value });
      } else {
        await updateSecret({ name, value });
      }
      ensureSecretTracked(name);
      resetForm();
    } catch (operationError) {
      console.error("Failed to persist secret", operationError);
    }
  };

  const handleDeleteSecret = async (name: string) => {
    try {
      await deleteSecret(name);
      const remaining = configuredSecrets.filter((secret) => secret !== name);
      setValue("secrets", remaining, { shouldDirty: true });
      if (formState.name === name) {
        resetForm();
      }
    } catch (operationError) {
      console.error("Failed to delete secret", operationError);
    }
  };

  const handleAddConfiguredSecret = () => {
    const value = customSecretName.trim().toUpperCase();
    if (!value) {
      return;
    }
    if (!configuredSecrets.includes(value)) {
      setValue("secrets", [...configuredSecrets, value], { shouldDirty: true });
    }
    setCustomSecretName("");
  };

  return (
    <Stack spacing={3}>
      <SectionCard
        eyebrow="Security"
        title="Repository secrets"
        description="Aapmagic now manages GitHub repository secrets directly. Add or update values here and we'll encrypt and upload them using the GitHub Actions API."
        action={
          <Tooltip title="Refresh secrets">
            <span>
              <IconButton onClick={() => refresh()} disabled={isLoading}>
                <RefreshIcon />
              </IconButton>
            </span>
          </Tooltip>
        }
      >
        <Stack spacing={3}>
          {error && (
            <Alert
              severity="error"
              onClose={clearError}
              sx={{ borderRadius: 2 }}
            >
              {error}
            </Alert>
          )}

          <Alert
            severity="info"
            sx={{ borderRadius: 2, bgcolor: "rgba(34,211,238,0.12)" }}
          >
            <AlertTitle>Secret values stay on GitHub</AlertTitle>
            Provide the plaintext value when creating or updating a secret. We
            encrypt locally using the repository public key before
            uploading�neither the extension nor Aapmagic servers store the
            value.
          </Alert>

          <Stack spacing={2.5}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={2}
              sx={{ alignItems: "stretch" }}
            >
              <TextField
                label="Secret name"
                placeholder="MY_SECRET"
                value={formState.name}
                onChange={(event) =>
                  setFormState((prev) => ({
                    ...prev,
                    name: event.target.value.toUpperCase(),
                  }))
                }
                sx={{ flex: 1 }}
              />
              <TextField
                label={
                  formState.mode === "create" ? "Secret value" : "New value"
                }
                type="password"
                value={formState.value}
                onChange={(event) =>
                  setFormState((prev) => ({
                    ...prev,
                    value: event.target.value,
                  }))
                }
                sx={{ flex: 1 }}
                helperText={
                  formState.mode === "update"
                    ? "GitHub requires a fresh value when updating a secret"
                    : "Stored securely in GitHub Actions"
                }
              />
            </Stack>
            <Stack direction="row" spacing={1.5}>
              {formState.mode === "update" && (
                <Button variant="text" onClick={resetForm} disabled={isSaving}>
                  Cancel edit
                </Button>
              )}
              <Button
                variant="contained"
                onClick={handleSecretSubmit}
                disabled={isSaving}
              >
                {isSaving ? (
                  <CircularProgress size={20} color="inherit" />
                ) : formState.mode === "create" ? (
                  "Save secret"
                ) : (
                  "Update secret"
                )}
              </Button>
            </Stack>
          </Stack>

          <Stack spacing={1.5}>
            <Typography variant="subtitle1" fontWeight={600}>
              Repository secrets
            </Typography>
            {isLoading ? (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <CircularProgress size={20} />
                <Typography variant="body2">Fetching secrets�</Typography>
              </Box>
            ) : secrets.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No repository secrets detected yet. Add one above to get
                started.
              </Typography>
            ) : (
              <Stack spacing={1.2}>
                {secrets.map((secret) => (
                  <Stack
                    key={secret.name}
                    direction="row"
                    spacing={2}
                    alignItems={{ xs: "flex-start", md: "center" }}
                    sx={{
                      border: "1px solid rgba(148,163,255,0.18)",
                      borderRadius: 2,
                      p: 1.5,
                      bgcolor: "rgba(255,255,255,0.02)",
                    }}
                  >
                    <Box sx={{ flex: 1 }}>
                      <Typography
                        variant="subtitle2"
                        sx={{ fontFamily: "monospace" }}
                      >
                        {secret.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Updated {formatTimestamp(secret.updatedAt)}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1}>
                      <Tooltip title="Update value">
                        <IconButton
                          onClick={() =>
                            setFormState({
                              mode: "update",
                              name: secret.name,
                              value: "",
                            })
                          }
                          size="small"
                          color="primary"
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete secret">
                        <span>
                          <IconButton
                            onClick={() => handleDeleteSecret(secret.name)}
                            size="small"
                            disabled={isDeleting}
                          >
                            {isDeleting ? (
                              <CircularProgress size={18} />
                            ) : (
                              <DeleteIcon fontSize="small" />
                            )}
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                  </Stack>
                ))}
              </Stack>
            )}
          </Stack>
        </Stack>
      </SectionCard>

      <SectionCard
        eyebrow="Playbooks"
        title="Recommended variables"
        description="Tap a secret to prefill the form above."
      >
        {recommendedSecrets.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No signing secrets are required for the current platform selection.
          </Typography>
        ) : (
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {recommendedSecrets.map((secret) => (
              <Chip
                key={secret.name}
                label={
                  <Box>
                    <Typography
                      component="span"
                      variant="subtitle2"
                      sx={{ fontFamily: "monospace" }}
                    >
                      {secret.name}
                    </Typography>
                    <Typography
                      component="span"
                      variant="caption"
                      sx={{ display: "block", mt: 0.5 }}
                    >
                      {secret.description}
                    </Typography>
                  </Box>
                }
                onClick={() =>
                  setFormState((prev) => ({ ...prev, name: secret.name }))
                }
                sx={{
                  height: "auto",
                  alignItems: "flex-start",
                  p: 1,
                  bgcolor: "rgba(255,255,255,0.02)",
                  borderRadius: 3,
                  border: "1px solid rgba(148,163,255,0.2)",
                  maxWidth: 240,
                  cursor: "pointer",
                }}
              />
            ))}
          </Stack>
        )}
      </SectionCard>

      <SectionCard
        eyebrow="Workflow"
        title="Reference secrets in YAML"
        description="Keep this list aligned with the secrets consumed in your scripts so the generated documentation calls them out explicitly."
        action={
          <Tooltip title="Add secret">
            <IconButton color="primary" onClick={handleAddConfiguredSecret}>
              <AddIcon />
            </IconButton>
          </Tooltip>
        }
      >
        <Stack spacing={2.5}>
          <TextField
            label="Secret name"
            placeholder="MY_ENV_VAR"
            value={customSecretName}
            onChange={(event) =>
              setCustomSecretName(event.target.value.toUpperCase())
            }
            helperText="Press the plus icon to append to the list."
          />

          <Stack spacing={1.5}>
            {configuredSecrets.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No custom secrets yet. Add any environment variables that your
                workflow expects.
              </Typography>
            ) : (
              configuredSecrets.map((_, index) => (
                <Stack
                  key={index}
                  direction="row"
                  spacing={1.5}
                  alignItems="center"
                  sx={{
                    border: "1px solid rgba(148,163,255,0.18)",
                    borderRadius: 2,
                    p: 1.5,
                    bgcolor: "rgba(255,255,255,0.02)",
                  }}
                >
                  <Controller
                    name={`secrets.${index}`}
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        variant="standard"
                        InputProps={{ disableUnderline: true }}
                        sx={{ flex: 1, fontFamily: "monospace" }}
                      />
                    )}
                  />
                  <IconButton
                    edge="end"
                    onClick={() => {
                      const updated = [...configuredSecrets];
                      updated.splice(index, 1);
                      setValue("secrets", updated, { shouldDirty: true });
                    }}
                  >
                    <DeleteIcon />
                  </IconButton>
                </Stack>
              ))
            )}
          </Stack>
        </Stack>
      </SectionCard>
    </Stack>
  );
};
