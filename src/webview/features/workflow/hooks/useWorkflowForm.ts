import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  DEFAULT_WORKFLOW_VALUES,
  WorkflowConfigFormData,
  WorkflowConfigSchema,
} from "@webview/features/workflow/schema";

type PartialWorkflowConfig = Partial<WorkflowConfigFormData> | undefined | null;

const mergeRecursive = <T extends Record<string, unknown>>(target: T, source?: Partial<T>): T => {
  if (!source) {
    return target;
  }

  const output: Record<string, unknown> = { ...target };

  for (const [key, value] of Object.entries(source)) {
    if (value === undefined) {
      continue;
    }

    const current = output[key];
    if (Array.isArray(value)) {
      output[key] = value.slice();
      continue;
    }

    if (value && typeof value === "object" && current && typeof current === "object") {
      output[key] = mergeRecursive(current as Record<string, unknown>, value as Record<string, unknown>);
      continue;
    }

    output[key] = value;
  }

  return output as T;
};

export const mergeWorkflowDefaults = (overrides: PartialWorkflowConfig): WorkflowConfigFormData =>
  mergeRecursive(structuredClone(DEFAULT_WORKFLOW_VALUES), overrides ?? undefined);

export const useWorkflowForm = (initialConfig: PartialWorkflowConfig) => {
  const defaultValues = useMemo(() => mergeWorkflowDefaults(initialConfig), [initialConfig]);

  return useForm<WorkflowConfigFormData>({
    resolver: zodResolver(WorkflowConfigSchema),
    defaultValues,
    mode: "onChange",
    reValidateMode: "onBlur",
    criteriaMode: "firstError",
  });
};
