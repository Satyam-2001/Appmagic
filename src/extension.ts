import * as vscode from "vscode";
import {
  GitHubService,
  DeploymentArtifact,
  DeploymentSummary,
} from "./services/github.service";
import { WorkflowService } from "./services/workflow.service";
import { SecretsService } from "./services/secrets.service";
import { RunnerService } from "./services/runner.service";
import { FlutterProjectDetector } from "./utils/flutter-detector";
import { WorkflowProvider } from "./providers/workflow.provider";
import { BuildProvider } from "./providers/build.provider";
import { SecretsProvider } from "./providers/secrets.provider";
import { RunnerProvider } from "./providers/runner.provider";
import { WorkflowConfigurationPanel } from "./panels/workflow-config.panel";

export function activate(context: vscode.ExtensionContext) {
  console.log("Aapmagic Flutter Actions extension is now active!");

  // Initialize services
  const githubService = new GitHubService();
  const workflowService = new WorkflowService(githubService);
  const secretsService = new SecretsService(githubService);
  const runnerService = new RunnerService(githubService);
  const flutterDetector = new FlutterProjectDetector();

  // Initialize providers
  const workflowProvider = new WorkflowProvider(workflowService);
  const buildProvider = new BuildProvider(githubService);
  const secretsProvider = new SecretsProvider(secretsService);
  const runnerProvider = new RunnerProvider(runnerService);

  // Register tree data providers
  vscode.window.createTreeView("appmagic.workflows", {
    treeDataProvider: workflowProvider,
    showCollapseAll: true,
  });

  const buildsTree = vscode.window.createTreeView("appmagic.builds", {
    treeDataProvider: buildProvider,
    showCollapseAll: true,
  });
  const applyBuildFilterMessage = () => {
    buildsTree.message =
      buildProvider.currentFilter === "all"
        ? undefined
        : `Filter: ${buildProvider.filterLabel}`;
  };
  applyBuildFilterMessage();
  const filterSubscription = buildProvider.onFilterChanged(() =>
    applyBuildFilterMessage(),
  );
  context.subscriptions.push(buildsTree, filterSubscription);

  vscode.window.createTreeView("appmagic.secrets", {
    treeDataProvider: secretsProvider,
    showCollapseAll: true,
  });

  vscode.window.createTreeView("appmagic.runners", {
    treeDataProvider: runnerProvider,
    showCollapseAll: true,
  });

  // Set context for Flutter project detection
  const updateFlutterContext = async () => {
    const isFlutterProject = await flutterDetector.isFlutterProject();
    vscode.commands.executeCommand(
      "setContext",
      "appmagic.isFlutterProject",
      isFlutterProject,
    );

    if (isFlutterProject) {
      const projectInfo = await flutterDetector.getFlutterProjectInfo();
      if (projectInfo) {
        vscode.window
          .showInformationMessage(
            `Flutter project detected: ${projectInfo.name}`,
            "Configure Workflow",
          )
          .then((selection) => {
            if (selection === "Configure Workflow") {
              vscode.commands.executeCommand("appmagic.configureWorkflow");
            }
          });
      }
    }
  };

  updateFlutterContext();

  // Watch for pubspec.yaml changes
  const watcher = vscode.workspace.createFileSystemWatcher("**/pubspec.yaml");
  watcher.onDidCreate(updateFlutterContext);
  watcher.onDidDelete(updateFlutterContext);
  context.subscriptions.push(watcher);

  // Register commands
  const initProjectCommand = vscode.commands.registerCommand(
    "appmagic.initProject",
    async () => {
      try {
        const result = await vscode.window.showInformationMessage(
          "Initialize Aapmagic project setup?",
          "Initialize",
          "Cancel",
        );

        if (result === "Initialize") {
          await workflowService.initializeProject();
          vscode.window.showInformationMessage(
            "Aapmagic project initialized successfully!",
          );
          workflowProvider.refresh();
        }
      } catch (error) {
        vscode.window.showErrorMessage(
          `Failed to initialize project: ${error}`,
        );
      }
    },
  );

  const configureWorkflowCommand = vscode.commands.registerCommand(
    "appmagic.configureWorkflow",
    async () => {
      try {
        const panel = new WorkflowConfigurationPanel(
          context.extensionUri,
          workflowService,
          secretsService,
          githubService,
        );
        await panel.show();
      } catch (error) {
        vscode.window.showErrorMessage(
          `Failed to open workflow configuration: ${error}`,
        );
      }
    },
  );

  const manageSecretsCommand = vscode.commands.registerCommand(
    "appmagic.manageSecrets",
    async () => {
      try {
        const secrets = await secretsService.listSecrets();
        const secretNames = secrets.map((s) => s.name);

        const action = await vscode.window.showQuickPick(
          ["Add Secret", "Edit Secret", "Delete Secret"],
          {
            placeHolder: "Select secret action",
          },
        );

        if (action === "Add Secret") {
          await addSecret(secretsService);
        } else if (action === "Edit Secret" && secretNames.length > 0) {
          const secretName = await vscode.window.showQuickPick(secretNames, {
            placeHolder: "Select secret to edit",
          });
          if (secretName) {
            await editSecret(secretsService, secretName);
          }
        } else if (action === "Delete Secret" && secretNames.length > 0) {
          const secretName = await vscode.window.showQuickPick(secretNames, {
            placeHolder: "Select secret to delete",
          });
          if (secretName) {
            await deleteSecret(secretsService, secretName);
          }
        }

        secretsProvider.refresh();
      } catch (error) {
        vscode.window.showErrorMessage(`Failed to manage secrets: ${error}`);
      }
    },
  );

  const manageRunnersCommand = vscode.commands.registerCommand(
    "appmagic.manageRunners",
    async () => {
      try {
        const runners = await runnerService.listRunners();

        const action = await vscode.window.showQuickPick(
          ["Add Runner", "Remove Runner", "View Runner Status"],
          {
            placeHolder: "Select runner action",
          },
        );

        if (action === "Add Runner") {
          await addRunner(runnerService);
        } else if (action === "Remove Runner") {
          const runnerNames = runners.map((r) => r.name);
          const runnerName = await vscode.window.showQuickPick(runnerNames, {
            placeHolder: "Select runner to remove",
          });
          if (runnerName) {
            await removeRunner(runnerService, runnerName);
          }
        } else if (action === "View Runner Status") {
          await showRunnerStatus(runners);
        }

        runnerProvider.refresh();
      } catch (error) {
        vscode.window.showErrorMessage(`Failed to manage runners: ${error}`);
      }
    },
  );

  const triggerBuildCommand = vscode.commands.registerCommand(
    "appmagic.triggerBuild",
    async () => {
      try {
        const workflows = await workflowService.listWorkflows();
        const workflowNames = workflows.map((w) => w.name);

        if (workflowNames.length === 0) {
          vscode.window.showWarningMessage(
            "No workflows found. Please configure a workflow first.",
          );
          return;
        }

        const selectedWorkflow = await vscode.window.showQuickPick(
          workflowNames,
          {
            placeHolder: "Select workflow to trigger",
          },
        );

        if (selectedWorkflow) {
          const branch = await vscode.window.showInputBox({
            prompt: "Enter branch name",
            value: "main",
          });

          if (branch) {
            await workflowService.triggerWorkflow(selectedWorkflow, branch);
            vscode.window.showInformationMessage(
              `Build triggered for workflow: ${selectedWorkflow}`,
            );
            buildProvider.refresh(true);
          }
        }
      } catch (error) {
        vscode.window.showErrorMessage(`Failed to trigger build: ${error}`);
      }
    },
  );

  const triggerBuildIconCommand = vscode.commands.registerCommand(
    "appmagic.triggerBuild.icon",
    () => vscode.commands.executeCommand("appmagic.triggerBuild"),
  );

  const viewBuildsCommand = vscode.commands.registerCommand(
    "appmagic.viewBuilds",
    async () => {
      try {
        const builds = await githubService.getWorkflowRuns();

        if (builds.length === 0) {
          vscode.window.showInformationMessage("No recent builds found.");
          return;
        }

        const buildItems = builds.map((build) => ({
          label: `${build.name} - ${build.status}`,
          description: `${build.head_branch || "unknown"} - ${new Date(build.created_at).toLocaleString()}`,
          detail: build.conclusion || "Running",
          build,
        }));

        const selectedBuild = await vscode.window.showQuickPick(buildItems, {
          placeHolder: "Select build to view details",
        });

        if (selectedBuild) {
          await vscode.env.openExternal(
            vscode.Uri.parse(selectedBuild.build.html_url),
          );
        }
      } catch (error) {
        vscode.window.showErrorMessage(`Failed to view builds: ${error}`);
      }
    },
  );

  const refreshBuildsCommand = vscode.commands.registerCommand(
    "appmagic.refreshBuilds",
    async () => {
      buildProvider.refresh(true);
    },
  );

  const refreshBuildsIconCommand = vscode.commands.registerCommand(
    "appmagic.refreshBuilds.icon",
    () => vscode.commands.executeCommand("appmagic.refreshBuilds"),
  );

  const filterBuildsCommand = vscode.commands.registerCommand(
    "appmagic.filterBuilds",
    async () => {
      const filterSource: Array<{
        label: string;
        value: "all" | "success" | "failed" | "running";
      }> = [
        { label: "All builds", value: "all" },
        { label: "Successful", value: "success" },
        { label: "Failed", value: "failed" },
        { label: "Running", value: "running" },
      ];

      const filterOptions = filterSource.map<
        vscode.QuickPickItem & {
          value: "all" | "success" | "failed" | "running";
        }
      >((option) => ({
        label: option.label,
        value: option.value,
        picked: option.value === buildProvider.currentFilter,
      }));

      const selection = await vscode.window.showQuickPick(filterOptions, {
        placeHolder: "Filter builds by status",
      });

      if (selection) {
        buildProvider.setFilter(selection.value);
      }
    },
  );

  const filterBuildsIconCommand = vscode.commands.registerCommand(
    "appmagic.filterBuilds.icon",
    () => vscode.commands.executeCommand("appmagic.filterBuilds"),
  );

  const downloadBuildArtifactCommand = vscode.commands.registerCommand(
    "appmagic.downloadBuildArtifact",
    async (artifact: DeploymentArtifact, run?: DeploymentSummary) => {
      if (!artifact) {
        return;
      }

      try {
        const defaultFileName = artifact.name.endsWith(".zip")
          ? artifact.name
          : `${artifact.name}.zip`;
        const workspaceUri = vscode.workspace.workspaceFolders?.[0]?.uri;
        const defaultUri = workspaceUri
          ? vscode.Uri.joinPath(workspaceUri, defaultFileName)
          : undefined;

        const targetUri = await vscode.window.showSaveDialog({
          defaultUri,
          saveLabel: "Save artifact",
          filters: { Zip: ["zip"] },
        });

        if (!targetUri) {
          return;
        }

        const buffer = await githubService.downloadArtifact(artifact.id);
        const data =
          buffer instanceof Uint8Array ? buffer : Uint8Array.from(buffer);
        await vscode.workspace.fs.writeFile(targetUri, data);

        const runName =
          run?.run.name ??
          (run?.run.run_number ? `Run #${run.run.run_number}` : "workflow run");
        vscode.window.showInformationMessage(
          `Saved ${artifact.name} from ${runName}.`,
        );
      } catch (error) {
        vscode.window.showErrorMessage(
          `Failed to download artifact: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    },
  );

  const deployWorkflowCommand = vscode.commands.registerCommand(
    "appmagic.deployWorkflow",
    async () => {
      try {
        const result = await vscode.window.showInformationMessage(
          "Deploy workflow to GitHub repository?",
          "Deploy",
          "Cancel",
        );

        if (result === "Deploy") {
          await workflowService.deployWorkflow();
          vscode.window.showInformationMessage(
            "Workflow deployed successfully!",
          );
          workflowProvider.refresh();
        }
      } catch (error) {
        vscode.window.showErrorMessage(`Failed to deploy workflow: ${error}`);
      }
    },
  );

  // Status bar item
  const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    100,
  );
  statusBarItem.text = "$(rocket) Aapmagic";
  statusBarItem.tooltip = "Aapmagic Flutter Actions";
  statusBarItem.command = "appmagic.configureWorkflow";

  // Show status bar item when Flutter project is detected
  flutterDetector.isFlutterProject().then((isFlutter) => {
    if (isFlutter) {
      statusBarItem.show();
    }
  });

  // Register all commands
  context.subscriptions.push(
    initProjectCommand,
    configureWorkflowCommand,
    manageSecretsCommand,
    manageRunnersCommand,
    triggerBuildCommand,
    triggerBuildIconCommand,
    viewBuildsCommand,
    refreshBuildsCommand,
    refreshBuildsIconCommand,
    filterBuildsCommand,
    filterBuildsIconCommand,
    downloadBuildArtifactCommand,
    deployWorkflowCommand,
    statusBarItem,
  );

  // Auto-refresh providers periodically
  const refreshInterval = setInterval(() => {
    if (vscode.workspace.workspaceFolders) {
      buildProvider.refresh(true);
    }
  }, 60000); // Refresh every minute

  context.subscriptions.push({
    dispose: () => clearInterval(refreshInterval),
  });

  // Welcome message for first-time users
  const hasShownWelcome = context.globalState.get(
    "appmagic.hasShownWelcome",
    false,
  );
  if (!hasShownWelcome) {
    flutterDetector.isFlutterProject().then((isFlutter) => {
      if (isFlutter) {
        vscode.window
          .showInformationMessage(
            "Welcome to Aapmagic Flutter Actions! Configure your first workflow to get started.",
            "Get Started",
            "Learn More",
          )
          .then((selection) => {
            if (selection === "Get Started") {
              vscode.commands.executeCommand("appmagic.configureWorkflow");
            } else if (selection === "Learn More") {
              vscode.env.openExternal(
                vscode.Uri.parse("https://docs.appmagic.io/"),
              );
            }
          });
      }
    });

    context.globalState.update("appmagic.hasShownWelcome", true);
  }
}

export function deactivate() {
  console.log("Aapmagic Flutter Actions extension is now deactivated.");
}

// Helper functions
async function addSecret(secretsService: SecretsService) {
  const name = await vscode.window.showInputBox({
    prompt: "Enter secret name",
    validateInput: (value) => {
      if (!value || value.trim().length === 0) {
        return "Secret name is required";
      }
      if (!/^[A-Z_][A-Z0-9_]*$/.test(value)) {
        return "Secret name must contain only uppercase letters, numbers, and underscores";
      }
      return null;
    },
  });

  if (!name) return;

  const value = await vscode.window.showInputBox({
    prompt: "Enter secret value",
    password: true,
    validateInput: (value) => {
      if (!value || value.trim().length === 0) {
        return "Secret value is required";
      }
      return null;
    },
  });

  if (!value) return;

  await secretsService.createSecret(name, value);
  vscode.window.showInformationMessage(`Secret ${name} created successfully!`);
}

async function editSecret(secretsService: SecretsService, secretName: string) {
  const newValue = await vscode.window.showInputBox({
    prompt: `Enter new value for secret ${secretName}`,
    password: true,
    validateInput: (value) => {
      if (!value || value.trim().length === 0) {
        return "Secret value is required";
      }
      return null;
    },
  });

  if (!newValue) return;

  await secretsService.updateSecret(secretName, newValue);
  vscode.window.showInformationMessage(
    `Secret ${secretName} updated successfully!`,
  );
}

async function deleteSecret(
  secretsService: SecretsService,
  secretName: string,
) {
  const result = await vscode.window.showWarningMessage(
    `Are you sure you want to delete secret ${secretName}?`,
    "Delete",
    "Cancel",
  );

  if (result === "Delete") {
    await secretsService.deleteSecret(secretName);
    vscode.window.showInformationMessage(
      `Secret ${secretName} deleted successfully!`,
    );
  }
}

async function addRunner(runnerService: RunnerService) {
  const name = await vscode.window.showInputBox({
    prompt: "Enter runner name",
    validateInput: (value) => {
      if (!value || value.trim().length === 0) {
        return "Runner name is required";
      }
      return null;
    },
  });

  if (!name) return;

  const labels = await vscode.window.showInputBox({
    prompt: "Enter runner labels (comma-separated)",
    value: "self-hosted,flutter",
  });

  if (!labels) return;

  await runnerService.createRunner(
    name,
    labels.split(",").map((l) => l.trim()),
  );
  vscode.window.showInformationMessage(
    `Runner ${name} registration initiated. Please complete setup on the runner machine.`,
  );
}

async function removeRunner(runnerService: RunnerService, runnerName: string) {
  const result = await vscode.window.showWarningMessage(
    `Are you sure you want to remove runner ${runnerName}?`,
    "Remove",
    "Cancel",
  );

  if (result === "Remove") {
    await runnerService.removeRunner(runnerName);
    vscode.window.showInformationMessage(
      `Runner ${runnerName} removed successfully!`,
    );
  }
}

async function showRunnerStatus(runners: any[]) {
  if (runners.length === 0) {
    vscode.window.showInformationMessage("No runners configured.");
    return;
  }

  const runnerItems = runners.map((runner) => ({
    label: runner.name,
    description: `${runner.status} - ${runner.os}`,
    detail: `Busy: ${runner.busy ? "Yes" : "No"} | Labels: ${runner.labels.map((l: any) => l.name).join(", ")}`,
  }));

  await vscode.window.showQuickPick(runnerItems, {
    placeHolder: "Runner Status",
  });
}
