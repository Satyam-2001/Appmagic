import * as vscode from "vscode";
import {
  DeploymentArtifact,
  DeploymentSummary,
  GitHubService,
} from "../services/github.service";

type BuildFilter = "all" | "success" | "failed" | "running";

const FILTER_LABELS: Record<BuildFilter, string> = {
  all: "All builds",
  success: "Successful",
  failed: "Failed",
  running: "Running",
};

const formatRelativeTime = (value: string): string => {
  const target = new Date(value);
  if (Number.isNaN(target.getTime())) {
    return value;
  }
  const now = new Date();
  const diffMs = now.getTime() - target.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) {
    return "moments ago";
  }
  if (diffMins < 60) {
    return `${diffMins} min ago`;
  }
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) {
    return `${diffHours} hr ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
};

const formatBytes = (bytes: number): string => {
  if (!bytes || bytes <= 0) {
    return "unknown size";
  }
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
};

const statusIconFor = (summary: DeploymentSummary): vscode.ThemeIcon => {
  const { status, conclusion } = summary.run;
  if (status === "completed") {
    switch (conclusion) {
      case "success":
        return new vscode.ThemeIcon(
          "check",
          new vscode.ThemeColor("charts.green"),
        );
      case "failure":
        return new vscode.ThemeIcon(
          "error",
          new vscode.ThemeColor("charts.red"),
        );
      case "cancelled":
        return new vscode.ThemeIcon(
          "circle-slash",
          new vscode.ThemeColor("charts.yellow"),
        );
      default:
        return new vscode.ThemeIcon(
          "circle-large-outline",
          new vscode.ThemeColor("charts.gray"),
        );
    }
  }
  if (status === "in_progress") {
    return new vscode.ThemeIcon(
      "sync~spin",
      new vscode.ThemeColor("charts.blue"),
    );
  }
  if (status === "queued") {
    return new vscode.ThemeIcon(
      "clock",
      new vscode.ThemeColor("charts.yellow"),
    );
  }
  return new vscode.ThemeIcon("question", new vscode.ThemeColor("charts.gray"));
};

class MessageTreeItem extends vscode.TreeItem {
  constructor(label: string, severity: "info" | "warning" | "error" = "info") {
    super(label, vscode.TreeItemCollapsibleState.None);
    this.contextValue = "appmagic.buildMessage";
    if (severity === "warning") {
      this.iconPath = new vscode.ThemeIcon("warning");
    } else if (severity === "error") {
      this.iconPath = new vscode.ThemeIcon("error");
    } else {
      this.iconPath = new vscode.ThemeIcon("info");
    }
  }
}

class BuildRunTreeItem extends vscode.TreeItem {
  constructor(public readonly summary: DeploymentSummary) {
    super(
      BuildRunTreeItem.buildLabel(summary),
      summary.artifacts.length
        ? vscode.TreeItemCollapsibleState.Collapsed
        : vscode.TreeItemCollapsibleState.None,
    );

    this.contextValue = "appmagic.buildRun";
    this.iconPath = statusIconFor(summary);

    const branch = summary.run.head_branch ?? "unknown branch";
    const actor = summary.run.actor ?? "unknown actor";
    this.description = `${branch} | ${formatRelativeTime(summary.run.updated_at)}`;
    const conclusionSuffix = summary.run.conclusion
      ? ` (${summary.run.conclusion})`
      : "";
    this.tooltip = `${summary.run.name}\nStatus: ${summary.run.status}${conclusionSuffix}\nTriggered by: ${actor}\nBranch: ${branch}`;

    if (summary.run.html_url) {
      this.command = {
        command: "vscode.open",
        title: "Open workflow run",
        arguments: [vscode.Uri.parse(summary.run.html_url)],
      };
    }
  }

  private static buildLabel(summary: DeploymentSummary): string {
    const { run } = summary;
    if (run.name && run.name.trim().length > 0) {
      return run.name;
    }
    if (run.run_number) {
      return `Run #${run.run_number}`;
    }
    return `Run ${run.id}`;
  }
}

class ArtifactTreeItem extends vscode.TreeItem {
  constructor(
    public readonly artifact: DeploymentArtifact,
    public readonly run: DeploymentSummary,
  ) {
    super(
      `${artifact.name} | ${formatBytes(artifact.sizeInBytes)}`,
      vscode.TreeItemCollapsibleState.None,
    );
    this.contextValue = "appmagic.buildArtifact";
    this.iconPath = new vscode.ThemeIcon("cloud-download");
    this.tooltip = artifact.expiresAt
      ? `Expires ${formatRelativeTime(artifact.expiresAt)}`
      : "Artifact download";
    this.command = {
      command: "appmagic.downloadBuildArtifact",
      title: "Download artifact",
      arguments: [artifact, run],
    };
  }
}

export class BuildProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
  private cachedDeployments: DeploymentSummary[] | null = null;
  private filter: BuildFilter = "all";

  private readonly _onDidChangeTreeData = new vscode.EventEmitter<
    vscode.TreeItem | undefined
  >();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  private readonly _onFilterChanged = new vscode.EventEmitter<BuildFilter>();
  readonly onFilterChanged = this._onFilterChanged.event;

  constructor(private readonly githubService: GitHubService) {}

  public refresh(forceReload = false): void {
    if (forceReload) {
      this.cachedDeployments = null;
    }
    this._onDidChangeTreeData.fire(undefined);
  }

  public get currentFilter(): BuildFilter {
    return this.filter;
  }

  public get filterLabel(): string {
    return FILTER_LABELS[this.filter];
  }

  public setFilter(filter: BuildFilter): void {
    if (this.filter === filter) {
      return;
    }
    this.filter = filter;
    this._onFilterChanged.fire(filter);
    this.refresh();
  }

  getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
    return element;
  }

  async getChildren(element?: vscode.TreeItem): Promise<vscode.TreeItem[]> {
    if (!element) {
      try {
        const deployments = await this.loadDeployments();
        const filtered = this.applyFilter(deployments);
        if (!filtered.length) {
          const message =
            this.filter === "all"
              ? "No builds found for this repository."
              : `No builds match the ${FILTER_LABELS[this.filter]} filter.`;
          return [new MessageTreeItem(message)];
        }
        return filtered.map((summary) => new BuildRunTreeItem(summary));
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return [
          new MessageTreeItem(`Failed to load builds: ${message}`, "error"),
        ];
      }
    }

    if (element instanceof BuildRunTreeItem) {
      if (!element.summary.artifacts.length) {
        return [
          new MessageTreeItem(
            "No artifacts were published for this run.",
            "info",
          ),
        ];
      }
      return element.summary.artifacts.map(
        (artifact) => new ArtifactTreeItem(artifact, element.summary),
      );
    }

    return [];
  }

  private async loadDeployments(): Promise<DeploymentSummary[]> {
    if (this.cachedDeployments) {
      return this.cachedDeployments;
    }
    this.cachedDeployments = await this.githubService.getRecentDeployments(20);
    return this.cachedDeployments;
  }

  private applyFilter(deployments: DeploymentSummary[]): DeploymentSummary[] {
    switch (this.filter) {
      case "success":
        return deployments.filter(
          ({ run }) =>
            run.status === "completed" && run.conclusion === "success",
        );
      case "failed":
        return deployments.filter(
          ({ run }) =>
            run.status === "completed" && run.conclusion === "failure",
        );
      case "running":
        return deployments.filter(
          ({ run }) => run.status === "in_progress" || run.status === "queued",
        );
      default:
        return deployments;
    }
  }
}
