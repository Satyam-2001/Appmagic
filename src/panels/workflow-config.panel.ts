import * as vscode from 'vscode';
import * as path from 'path';
import { WorkflowService, WorkflowConfig } from '../services/workflow.service';
import { SecretsService } from '../services/secrets.service';
import { GitHubService, Secret, DeploymentSummary, WorkflowArtifact } from '../services/github.service';

export class WorkflowConfigurationPanel {
    private panel: vscode.WebviewPanel | undefined;

    constructor(
        private extensionUri: vscode.Uri,
        private workflowService: WorkflowService,
        private secretsService: SecretsService,
        private githubService: GitHubService
    ) {}

    public async show(): Promise<void> {
        if (this.panel) {
            this.panel.reveal();
            return;
        }

        this.panel = vscode.window.createWebviewPanel(
            'workflowConfig',
            'Configure Workflow',
            vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [
                    vscode.Uri.joinPath(this.extensionUri, 'out', 'webview'),
                    vscode.Uri.joinPath(this.extensionUri, 'out')
                ]
            }
        );

        this.panel.webview.html = this.getWebviewContent();

        this.panel.webview.onDidReceiveMessage(
            async (message) => {
                switch (message.command) {
                    case 'saveWorkflow':
                        await this.saveWorkflow(message.config);
                        break;
                    case 'previewWorkflow':
                        await this.previewWorkflow(message.config);
                        break;
                    case 'loadTemplate':
                        await this.loadTemplate(message.templateName);
                        break;
                    case 'detectProject':
                        await this.detectProjectSettings();
                        break;
                    case 'listSecrets':
                        await this.listSecrets();
                        break;
                    case 'createSecret':
                        await this.createSecret(message.secret?.name, message.secret?.value);
                        break;
                    case 'updateSecret':
                        await this.updateSecret(message.secret?.name, message.secret?.value);
                        break;
                    case 'deleteSecret':
                        await this.deleteSecret(message.secretName);
                        break;
                    case 'listDeployments':
                        await this.listDeployments();
                        break;
                    case 'downloadArtifact':
                        await this.downloadArtifact(message.artifactId, message.artifactName);
                        break;
                }
            },
            undefined
        );

        this.panel.onDidDispose(() => {
            this.panel = undefined;
        });

        // Load initial data
        await this.loadInitialData();
    }

    private async saveWorkflow(config: WorkflowConfig): Promise<void> {
        try {
            await this.workflowService.deployWorkflow(config);
            vscode.window.showInformationMessage('Workflow saved and deployed successfully!');
            this.panel?.webview.postMessage({
                command: 'workflowSaved',
                message: 'Workflow saved and deployed successfully!'
            });
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to save workflow: ${error}`);
            this.panel?.webview.postMessage({
                command: 'workflowSaveFailed',
                error: error instanceof Error ? error.message : String(error)
            });
        }
    }

    private async previewWorkflow(config: WorkflowConfig): Promise<void> {
        try {
            const workflowContent = await this.workflowService.generateWorkflow(config);

            // Send the YAML content back to React component
            this.panel?.webview.postMessage({
                command: 'previewResult',
                yaml: workflowContent
            });

            // Also open in VSCode editor
            const doc = await vscode.workspace.openTextDocument({
                content: workflowContent,
                language: 'yaml'
            });
            await vscode.window.showTextDocument(doc, vscode.ViewColumn.Beside);
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to preview workflow: ${error}`);
        }
    }

    private async loadTemplate(templateName: string): Promise<void> {
        const templates = this.workflowService.getTemplates();
        const template = templates.find(t => t.name === templateName);

        if (template) {
            this.panel?.webview.postMessage({
                command: 'loadTemplateData',
                template: template
            });
        }
    }

    private async detectProjectSettings(): Promise<void> {
        // This would analyze the current project and suggest settings
        const projectInfo = {
            name: 'Flutter App',
            platforms: ['android', 'ios'],
            hasTests: true,
            dependencies: ['flutter', 'cupertino_icons']
        };

        this.panel?.webview.postMessage({
            command: 'projectDetected',
            projectInfo: projectInfo
        });
    }

    private async loadInitialData(): Promise<void> {
        const templates = this.workflowService.getTemplates();
        const secrets = await this.secretsService.listSecrets();
        const deployments = await this.safeGetDeployments();

        this.panel?.webview.postMessage({
            command: 'loadInitialData',
            templates: templates,
            secrets: this.mapSecrets(secrets),
            deployments
        });
    }

    private async listSecrets(): Promise<void> {
        try {
            const secrets = await this.secretsService.listSecrets();
            this.panel?.webview.postMessage({
                command: 'secretsLoaded',
                secrets: this.mapSecrets(secrets)
            });
        } catch (error) {
            this.panel?.webview.postMessage({
                command: 'secretOperationFailed',
                error: error instanceof Error ? error.message : String(error)
            });
        }
    }

    private async createSecret(name?: string, value?: string): Promise<void> {
        if (!name || !value) {
            return;
        }
        try {
            await this.secretsService.createSecret(name, value);
            await this.postSecretsUpdated();
        } catch (error) {
            this.panel?.webview.postMessage({
                command: 'secretOperationFailed',
                error: error instanceof Error ? error.message : String(error)
            });
        }
    }

    private async updateSecret(name?: string, value?: string): Promise<void> {
        if (!name || !value) {
            return;
        }
        try {
            await this.secretsService.updateSecret(name, value);
            await this.postSecretsUpdated();
        } catch (error) {
            this.panel?.webview.postMessage({
                command: 'secretOperationFailed',
                error: error instanceof Error ? error.message : String(error)
            });
        }
    }

    private async deleteSecret(name?: string): Promise<void> {
        if (!name) {
            return;
        }
        try {
            await this.secretsService.deleteSecret(name);
            await this.postSecretsUpdated();
        } catch (error) {
            this.panel?.webview.postMessage({
                command: 'secretOperationFailed',
                error: error instanceof Error ? error.message : String(error)
            });
        }
    }

    private async postSecretsUpdated(): Promise<void> {
        const secrets = await this.secretsService.listSecrets();
        this.panel?.webview.postMessage({
            command: 'secretsUpdated',
            secrets: this.mapSecrets(secrets)
        });
    }

    private async safeGetDeployments(): Promise<any[]> {
        try {
            const deployments = await this.githubService.getRecentDeployments(8);
            return this.mapDeployments(deployments);
        } catch (error) {
            console.error('Failed to load deployments:', error);
            return [];
        }
    }

    private async listDeployments(): Promise<void> {
        const deployments = await this.safeGetDeployments();
        this.panel?.webview.postMessage({
            command: 'deploymentsLoaded',
            deployments
        });
    }

    private async downloadArtifact(artifactId?: number, artifactName?: string): Promise<void> {
        if (!artifactId) {
            return;
        }

        try {
            const defaultFileName = artifactName?.endsWith('.zip') ? artifactName : `${artifactName ?? 'artifact'}.zip`;
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri;
            const defaultUri = workspaceFolder
                ? vscode.Uri.joinPath(workspaceFolder, defaultFileName)
                : undefined;

            const targetUri = await vscode.window.showSaveDialog({
                defaultUri,
                saveLabel: 'Save artifact',
                filters: { Zip: ['zip'] }
            });

            if (!targetUri) {
                return;
            }

            const buffer = await this.githubService.downloadArtifact(artifactId);
            await vscode.workspace.fs.writeFile(targetUri, new Uint8Array(buffer));

            vscode.window.showInformationMessage(`Artifact saved to ${targetUri.fsPath}`);
            this.panel?.webview.postMessage({
                command: 'artifactDownloadComplete',
                artifactId,
                path: targetUri.fsPath
            });
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            vscode.window.showErrorMessage(`Failed to download artifact: ${message}`);
            this.panel?.webview.postMessage({
                command: 'artifactDownloadFailed',
                artifactId,
                error: message
            });
        }
    }

    private mapSecrets(secrets: Secret[]): { name: string; createdAt: string; updatedAt: string }[] {
        return secrets.map(secret => ({
            name: secret.name,
            createdAt: secret.created_at,
            updatedAt: secret.updated_at
        }));
    }

    private mapDeployments(deployments: DeploymentSummary[]): any[] {
        return deployments.map(({ run, artifacts }) => ({
            runId: run.id,
            name: run.name,
            status: run.status,
            conclusion: run.conclusion,
            branch: run.head_branch,
            event: run.event,
            actor: run.actor,
            runNumber: run.run_number,
            htmlUrl: run.html_url,
            createdAt: run.created_at,
            updatedAt: run.updated_at,
            artifacts: this.mapArtifacts(artifacts)
        }));
    }

    private mapArtifacts(artifacts: WorkflowArtifact[]): any[] {
        return artifacts.map(artifact => ({
            id: artifact.id,
            name: artifact.name,
            sizeInBytes: artifact.sizeInBytes,
            downloadUrl: artifact.downloadUrl,
            expiresAt: artifact.expiresAt
        }));
    }

    private getWebviewContent(): string {
        const reactAppUri = this.panel?.webview.asWebviewUri(
            vscode.Uri.joinPath(this.extensionUri, 'out', 'webview', 'index.js')
        );

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${this.panel?.webview.cspSource} 'unsafe-inline'; script-src ${this.panel?.webview.cspSource} 'unsafe-inline';">
    <title>Workflow Configuration</title>
<style>
        body.vscode-body {
            margin: 0;
            background-color: var(--vscode-editor-background);
            color: var(--vscode-foreground);
            color-scheme: light dark;
            font-family: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif;
            transition: background-color 120ms ease, color 120ms ease;
        }
        *, *::before, *::after {
            box-sizing: border-box;
        }
    </style>
</head>
<body class="vscode-body">
    <div id="root"></div>
    <script>
        const vscode = acquireVsCodeApi();

        // Global functions that React components can call
        window.vscodeApi = {
            postMessage: (message) => vscode.postMessage(message),
            getState: () => vscode.getState(),
            setState: (state) => vscode.setState(state)
        };

        // Pass initial data to React app
        window.initialData = {
            templates: ${JSON.stringify(this.workflowService.getTemplates())},
            config: null,
            secrets: [],
            deployments: []
        };
    </script>
    <script src="${reactAppUri}"></script>
</body>
</html>`;
    }
}

