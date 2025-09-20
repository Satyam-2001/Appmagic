import {
  WorkflowConfigFormData,
  WorkflowTemplate,
} from "@webview/features/workflow/schema";

export interface RepositorySecret {
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeploymentArtifact {
  id: number;
  name: string;
  sizeInBytes: number;
  downloadUrl: string;
  expiresAt?: string | null;
}

export interface DeploymentRecord {
  runId: number;
  name: string;
  status: string;
  conclusion: string | null;
  branch: string | null;
  event?: string;
  actor?: string;
  runNumber?: number;
  htmlUrl: string;
  createdAt: string;
  updatedAt: string;
  artifacts: DeploymentArtifact[];
}

export interface VSCodeApi {
  postMessage: (message: Record<string, unknown>) => void;
  getState: () => unknown;
  setState: (state: unknown) => void;
}

export interface DetectedProject {
  name?: string;
  platforms?: string[];
  hasTests?: boolean;
  dependencies?: string[];
}

export type VSCodeInboundMessage =
  | {
      command: "loadInitialData";
      templates: WorkflowTemplate[];
      config?: Partial<WorkflowConfigFormData>;
      secrets?: RepositorySecret[];
      deployments?: DeploymentRecord[];
    }
  | { command: "loadTemplateData"; template: WorkflowTemplate }
  | { command: "projectDetected"; projectInfo: DetectedProject }
  | { command: "previewResult"; yaml: string }
  | { command: "workflowSaved"; message?: string }
  | { command: "workflowSaveFailed"; error: string }
  | { command: "secretsLoaded"; secrets: RepositorySecret[] }
  | { command: "secretsUpdated"; secrets: RepositorySecret[] }
  | { command: "secretOperationFailed"; error: string }
  | { command: "deploymentsLoaded"; deployments: DeploymentRecord[] }
  | { command: "artifactDownloadComplete"; artifactId: number; path: string }
  | { command: "artifactDownloadFailed"; artifactId?: number; error: string };

export type VSCodeOutboundMessage =
  | { command: "saveWorkflow"; config: WorkflowConfigFormData }
  | { command: "previewWorkflow"; config: WorkflowConfigFormData }
  | { command: "detectProject" }
  | { command: "loadTemplate"; templateName: string }
  | { command: "listSecrets" }
  | { command: "createSecret"; secret: { name: string; value: string } }
  | { command: "updateSecret"; secret: { name: string; value: string } }
  | { command: "deleteSecret"; secretName: string }
  | { command: "listDeployments" }
  | { command: "downloadArtifact"; artifactId: number; artifactName?: string };

type MessageCommand = VSCodeInboundMessage["command"];

type MessageMap = {
  [K in MessageCommand]: Extract<VSCodeInboundMessage, { command: K }>;
};

type OutboundCommand = VSCodeOutboundMessage["command"];

const RESPONSE_EVENT_BY_COMMAND: Record<
  OutboundCommand,
  MessageCommand | null
> = {
  saveWorkflow: "workflowSaved",
  previewWorkflow: "previewResult",
  detectProject: "projectDetected",
  loadTemplate: "loadTemplateData",
  listSecrets: "secretsLoaded",
  createSecret: "secretsUpdated",
  updateSecret: "secretsUpdated",
  deleteSecret: "secretsUpdated",
  listDeployments: "deploymentsLoaded",
  downloadArtifact: null,
};

export class VSCodeBridge {
  private listeners = new Map<
    MessageCommand,
    Set<(payload: VSCodeInboundMessage) => void>
  >();
  private pending = new Map<
    MessageCommand,
    Array<(payload: VSCodeInboundMessage) => void>
  >();

  constructor(private api: VSCodeApi) {
    this.handleMessage = this.handleMessage.bind(this);
    window.addEventListener("message", this.handleMessage);
  }

  public dispose(): void {
    window.removeEventListener("message", this.handleMessage);
    this.listeners.clear();
    this.pending.clear();
  }

  public postMessage(message: VSCodeOutboundMessage): void {
    this.api.postMessage(message);
  }

  public on<K extends MessageCommand>(
    command: K,
    handler: (payload: MessageMap[K]) => void,
  ): () => void {
    let handlers = this.listeners.get(command);
    if (!handlers) {
      handlers = new Set();
      this.listeners.set(command, handlers);
    }
    const wrapped: (payload: VSCodeInboundMessage) => void = (message) => {
      handler(message as MessageMap[K]);
    };
    handlers.add(wrapped);
    return () => {
      handlers?.delete(wrapped);
      if (handlers && handlers.size === 0) {
        this.listeners.delete(command);
      }
    };
  }

  public once<K extends MessageCommand>(command: K): Promise<MessageMap[K]> {
    return new Promise((resolve) => {
      const resolver = (payload: VSCodeInboundMessage) =>
        resolve(payload as MessageMap[K]);
      const pending = this.pending.get(command) ?? [];
      pending.push(resolver);
      this.pending.set(command, pending);
    });
  }

  public invoke<T extends OutboundCommand>(
    message: Extract<VSCodeOutboundMessage, { command: T }>,
  ): Promise<
    MessageMap[NonNullable<(typeof RESPONSE_EVENT_BY_COMMAND)[T]>]
  > | void {
    const responseEvent = RESPONSE_EVENT_BY_COMMAND[message.command];
    this.postMessage(message);
    if (!responseEvent) {
      return;
    }
    return this.once(responseEvent) as Promise<
      MessageMap[NonNullable<(typeof RESPONSE_EVENT_BY_COMMAND)[T]>]
    >;
  }

  private handleMessage(event: MessageEvent<VSCodeInboundMessage>): void {
    const message = event.data;
    if (!message || typeof message !== "object" || !("command" in message)) {
      return;
    }

    const { command } = message;

    const pendingResolvers = this.pending.get(command);
    if (pendingResolvers?.length) {
      const resolver = pendingResolvers.shift();
      if (resolver) {
        resolver(message);
      }
      if (!pendingResolvers.length) {
        this.pending.delete(command);
      }
    }

    const handlers = this.listeners.get(command);
    if (!handlers?.size) {
      return;
    }

    handlers.forEach((handler) => handler(message));
  }
}

export interface InitialWebviewState {
  templates: WorkflowTemplate[];
  config?: Partial<WorkflowConfigFormData> | null;
  secrets?: RepositorySecret[];
  deployments?: DeploymentRecord[];
}

export const createVSCodeBridge = (api: VSCodeApi): VSCodeBridge =>
  new VSCodeBridge(api);
