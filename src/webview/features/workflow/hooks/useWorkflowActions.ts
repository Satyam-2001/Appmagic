import { useMutation } from "@tanstack/react-query";
import { useVSCodeBridge } from "@webview/app/providers";
import {
  WorkflowConfigFormData,
  WorkflowTemplate,
} from "@webview/features/workflow/schema";
import { DetectedProject } from "@webview/app/bridge";

export const useWorkflowActions = () => {
  const bridge = useVSCodeBridge();

  const saveWorkflow = useMutation({
    mutationKey: ["workflow", "save"],
    mutationFn: async (config: WorkflowConfigFormData) => {
      const result = await bridge.invoke({ command: "saveWorkflow", config });
      if (!result || result.command !== "workflowSaved") {
        throw new Error("Workflow save acknowledgement was not received from VS Code");
      }
      return result;
    },
  });

  const previewWorkflow = useMutation({
    mutationKey: ["workflow", "preview"],
    mutationFn: async (config: WorkflowConfigFormData) => {
      const result = await bridge.invoke({ command: "previewWorkflow", config });
      if (result && result.command === "previewResult") {
        return result.yaml;
      }
      throw new Error("Preview result was not returned by the extension");
    },
  });

  const detectProject = useMutation({
    mutationKey: ["workflow", "detect"],
    mutationFn: async (): Promise<DetectedProject | undefined> => {
      const result = await bridge.invoke({ command: "detectProject" });
      if (result && result.command === "projectDetected") {
        return result.projectInfo;
      }
      throw new Error("Project detection response not received");
    },
  });

  const loadTemplate = useMutation({
    mutationKey: ["workflow", "template"],
    mutationFn: async (templateName: string): Promise<WorkflowTemplate | undefined> => {
      const result = await bridge.invoke({ command: "loadTemplate", templateName });
      if (result && result.command === "loadTemplateData") {
        return result.template;
      }
      return undefined;
    },
  });

  return {
    saveWorkflow,
    previewWorkflow,
    detectProject,
    loadTemplate,
  };
};
