import { z } from "zod";

export const PushTriggerSchema = z
  .object({
    branches: z.array(z.string().min(1, "Branch name is required")).optional(),
    tags: z.array(z.string().min(1, "Tag pattern is required")).optional(),
  })
  .refine(
    (value) => (value.branches?.length ?? 0) > 0 || (value.tags?.length ?? 0) > 0,
    {
      message: "Specify at least one branch or tag pattern.",
    },
  );

export const BranchTriggerSchema = z.object({
  branches: z.array(z.string().min(1, "Branch name is required")),
});

export const PlatformAndroidSchema = z.object({
  enabled: z.boolean(),
  buildType: z.enum(["release", "debug"]),
  flavor: z.string().optional(),
  signing: z
    .object({
      keystore: z.string().optional(),
      keystorePassword: z.string().optional(),
      keyAlias: z.string().optional(),
      keyPassword: z.string().optional(),
    })
    .partial()
    .optional(),
});

export const PlatformIOSSchema = z.object({
  enabled: z.boolean(),
  buildType: z.enum(["release", "debug"]),
  scheme: z.string().min(1, "Scheme is required"),
  exportMethod: z.enum(["app-store", "ad-hoc", "development", "enterprise"]).optional(),
  signing: z
    .object({
      certificateId: z.string().optional(),
      provisioningProfile: z.string().optional(),
    })
    .partial()
    .optional(),
});

export const PlatformWebSchema = z.object({
  enabled: z.boolean(),
  baseHref: z.string().min(1, "Base HREF is required"),
});

export const PlatformsSchema = z.object({
  android: PlatformAndroidSchema,
  ios: PlatformIOSSchema,
  web: PlatformWebSchema,
});

export const EnvironmentSchema = z.object({
  flutterVersion: z.enum(["stable", "beta", "dev", "3.16.0", "3.13.0"]),
  javaVersion: z.enum(["11", "17", "21"]),
  nodeVersion: z.enum(["18", "20", "21"]),
});

export const ArtifactsSchema = z.object({
  enabled: z.boolean(),
  retention: z.number().int().min(1).max(90),
  paths: z.array(z.string().min(1)),
});

export const PostBuildSchema = z.object({
  testCommand: z.string().optional(),
  deployCommand: z.string().optional(),
  publishToStores: z.boolean().optional(),
});

export const WorkflowTemplateSchema = z.object({
  name: z.string(),
  description: z.string(),
  platforms: z.array(z.string()),
  spotlight: z.string().optional(),
});

export const WorkflowConfigSchema = z.object({
  name: z.string().min(1, "Workflow name is required"),
  triggers: z.object({
    push: PushTriggerSchema.optional(),
    pull_request: BranchTriggerSchema.optional(),
    workflow_dispatch: z.object({}).optional(),
    schedule: z
      .array(
        z.object({
          cron: z.string().min(1, "Cron expression is required"),
        }),
      )
      .optional(),
  }),
  platforms: PlatformsSchema,
  environment: EnvironmentSchema,
  secrets: z.array(z.string()),
  artifacts: ArtifactsSchema,
  notifications: z.object({}).passthrough(),
  postBuild: PostBuildSchema,
});

export type WorkflowConfigFormData = z.infer<typeof WorkflowConfigSchema>;
export type WorkflowTemplate = z.infer<typeof WorkflowTemplateSchema>;
export type PushTriggerConfig = z.infer<typeof PushTriggerSchema>;
export type BranchTriggerConfig = z.infer<typeof BranchTriggerSchema>;
export type PlatformAndroid = z.infer<typeof PlatformAndroidSchema>;
export type PlatformIOS = z.infer<typeof PlatformIOSSchema>;
export type PlatformWeb = z.infer<typeof PlatformWebSchema>;
export type EnvironmentConfig = z.infer<typeof EnvironmentSchema>;
export type ArtifactsConfig = z.infer<typeof ArtifactsSchema>;
export type PostBuildConfig = z.infer<typeof PostBuildSchema>;

export const DEFAULT_WORKFLOW_VALUES: WorkflowConfigFormData = {
  name: "Flutter CI/CD",
  triggers: {
    push: { branches: ["main", "develop"], tags: [] },
    pull_request: { branches: ["main", "develop"] },
    workflow_dispatch: {},
  },
  platforms: {
    android: {
      enabled: true,
      buildType: "release",
      flavor: "",
    },
    ios: {
      enabled: true,
      buildType: "release",
      scheme: "Runner",
      exportMethod: "app-store",
    },
    web: {
      enabled: false,
      baseHref: "/",
    },
  },
  environment: {
    flutterVersion: "stable",
    javaVersion: "11",
    nodeVersion: "18",
  },
  secrets: [],
  artifacts: {
    enabled: true,
    retention: 7,
    paths: [
      "build/app/outputs/flutter-apk/*.apk",
      "build/ios/ipa/*.ipa",
    ],
  },
  notifications: {},
  postBuild: {
    testCommand: "flutter test",
    deployCommand: "",
    publishToStores: false,
  },
};
