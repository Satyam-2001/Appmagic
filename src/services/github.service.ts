import * as vscode from 'vscode';
import { Octokit } from '@octokit/rest';

export interface GitHubRepository {
    owner: string;
    repo: string;
    fullName: string;
}

export interface WorkflowRun {
    id: number;
    name: string;
    status: string;
    conclusion: string | null;
    html_url: string;
    head_branch: string | null;
    created_at: string;
    updated_at: string;
    event?: string;
    run_number?: number;
    actor?: string;
}

export interface Secret {
    name: string;
    created_at: string;
    updated_at: string;
}

export interface WorkflowArtifact {
    id: number;
    name: string;
    sizeInBytes: number;
    downloadUrl: string;
    expiresAt?: string | null;
}

export type DeploymentArtifact = WorkflowArtifact;

export interface DeploymentSummary {
    run: WorkflowRun;
    artifacts: DeploymentArtifact[];
}

export interface Runner {
    id: number;
    name: string;
    os: string;
    status: string;
    busy: boolean;
    labels: { name: string }[];
}

export class GitHubService {
    private octokit: Octokit | null = null;
    private repository: GitHubRepository | null = null;

    constructor() {
        this.initializeOctokit();
    }

    private async initializeOctokit(): Promise<void> {
        const token = await this.getGitHubToken();
        if (token) {
            this.octokit = new Octokit({
                auth: token
            });

            // Try to detect repository from workspace
            await this.detectRepository();
        }
    }

    private async getGitHubToken(): Promise<string | null> {
        // 1. Check VS Code settings first
        const config = vscode.workspace.getConfiguration('appmagic');
        let token = config.get<string>('githubToken');
        if (token) {
            console.log('Using GitHub token from VS Code settings');
            return token.trim();
        }

        // 2. Check environment variables
        token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
        if (token) {
            console.log('Using GitHub token from environment variables');
            return token.trim();
        }

        // 3. Try to get token from GitHub CLI if available
        try {
            const { exec } = require('child_process');
            const { promisify } = require('util');
            const execAsync = promisify(exec);

            const { stdout } = await execAsync('gh auth token');
            token = stdout.trim();
            if (token) {
                console.log('Using GitHub token from GitHub CLI (gh auth)');
                return token;
            }
        } catch (error) {
            // GitHub CLI not available or not authenticated
            console.log('GitHub CLI not available or not authenticated');
        }

        // 4. Try to use VS Code's built-in GitHub authentication
        try {
            const session = await vscode.authentication.getSession('github', ['repo', 'workflow'], {
                createIfNone: false
            });
            if (session && session.accessToken) {
                console.log('Using GitHub token from VS Code built-in authentication');
                return session.accessToken.trim();
            }
        } catch (error) {
            console.log('VS Code GitHub authentication not available');
        }

        // 5. If all else fails, ask the user but with better options
        const choice = await vscode.window.showInformationMessage(
            'GitHub authentication is required for Aapmagic extension. How would you like to authenticate?',
            'Use VS Code GitHub',
            'Use GitHub CLI',
            'Enter PAT Token',
            'Cancel'
        );

        if (choice === 'Use VS Code GitHub') {
            try {
                const session = await vscode.authentication.getSession('github', ['repo', 'workflow'], {
                    createIfNone: true
                });
                if (session && session.accessToken) {
                    console.log('Authenticated using VS Code GitHub integration');
                    return session.accessToken.trim();
                }
            } catch (error) {
                vscode.window.showErrorMessage('Failed to authenticate with VS Code GitHub integration');
            }
        } else if (choice === 'Use GitHub CLI') {
            const terminal = vscode.window.createTerminal('GitHub CLI Auth');
            terminal.show();
            terminal.sendText('gh auth login');

            vscode.window.showInformationMessage(
                'Please complete GitHub CLI authentication in the terminal, then reload the extension.',
                'Reload Extension'
            ).then(selection => {
                if (selection === 'Reload Extension') {
                    vscode.commands.executeCommand('workbench.action.reloadWindow');
                }
            });
            return null;
        } else if (choice === 'Enter PAT Token') {
            token = await vscode.window.showInputBox({
                prompt: 'Enter your GitHub Personal Access Token (with repo and workflow permissions)',
                password: true,
                placeHolder: 'ghp_... or github_pat_...',
                validateInput: (value) => {
                    if (!value || value.trim().length === 0) {
                        return 'GitHub token is required';
                    }
                    return null;
                }
            });

            if (token) {
                await config.update('githubToken', token, vscode.ConfigurationTarget.Global);
                return token;
            }
        }

        return null;
    }

    private async detectRepository(): Promise<void> {
        if (!vscode.workspace.workspaceFolders) {
            return;
        }

        try {
            // Try to get repository info from git remote
            const workspaceRoot = vscode.workspace.workspaceFolders[0].uri.fsPath;
            const git = vscode.extensions.getExtension('vscode.git')?.exports;

            if (git) {
                const gitApi = git.getAPI(1);
                const repositories = gitApi.repositories;

                if (repositories.length > 0) {
                    const repo = repositories[0];
                    const remotes = repo.state.remotes;

                    for (const remote of remotes) {
                        if (remote.name === 'origin' && remote.fetchUrl) {
                            const match = remote.fetchUrl.match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?$/);
                            if (match) {
                                this.repository = {
                                    owner: match[1],
                                    repo: match[2],
                                    fullName: `${match[1]}/${match[2]}`
                                };
                                break;
                            }
                        }
                    }
                }
            }
        } catch (error) {
            console.error('Failed to detect repository:', error);
        }
    }

    public async ensureAuthenticated(): Promise<boolean> {
        if (!this.octokit) {
            await this.initializeOctokit();
        }

        if (!this.octokit) {
            console.log('GitHub authentication not configured');
            return false;
        }

        try {
            await this.octokit.users.getAuthenticated();
            return true;
        } catch (error) {
            console.log('GitHub authentication check failed:', error);
            return false;
        }
    }

    public async ensureRepository(): Promise<GitHubRepository | null> {
        if (!this.repository) {
            await this.detectRepository();
        }

        if (!this.repository) {
            const repoInput = await vscode.window.showInputBox({
                prompt: 'Enter GitHub repository (owner/repo)',
                validateInput: (value) => {
                    if (!value || !value.includes('/')) {
                        return 'Please enter repository in format: owner/repo';
                    }
                    return null;
                }
            });

            if (repoInput) {
                const [owner, repo] = repoInput.split('/');
                this.repository = {
                    owner,
                    repo,
                    fullName: repoInput
                };
            }
        }

        return this.repository;
    }

    public async getWorkflowRuns(): Promise<WorkflowRun[]> {
        if (!await this.ensureAuthenticated()) return [];

        const repo = await this.ensureRepository();
        if (!repo) return [];

        try {
            const response = await this.octokit!.actions.listWorkflowRunsForRepo({
                owner: repo.owner,
                repo: repo.repo,
                per_page: 10
            });

            return response.data.workflow_runs.map(run => ({
                id: run.id,
                name: run.name || 'Unnamed Workflow',
                status: run.status || 'unknown',
                conclusion: run.conclusion,
                html_url: run.html_url,
                head_branch: run.head_branch,
                created_at: run.created_at,
                updated_at: run.updated_at,
                event: run.event,
                run_number: run.run_number,
                actor: run.actor?.login
            }));
        } catch (error) {
            console.error('Failed to fetch workflow runs:', error);
            return [];
        }
    }

    public async getWorkflowRunArtifacts(runId: number): Promise<WorkflowArtifact[]> {
        if (!await this.ensureAuthenticated()) return [];

        const repo = await this.ensureRepository();
        if (!repo) return [];

        try {
            const response = await this.octokit!.actions.listWorkflowRunArtifacts({
                owner: repo.owner,
                repo: repo.repo,
                run_id: runId,
                per_page: 50
            });

            return response.data.artifacts.map(artifact => ({
                id: artifact.id,
                name: artifact.name,
                sizeInBytes: artifact.size_in_bytes,
                downloadUrl: artifact.archive_download_url,
                expiresAt: artifact.expires_at
            }));
        } catch (error) {
            console.error(`Failed to fetch artifacts for run ${runId}:`, error);
            return [];
        }
    }

    public async downloadArtifact(artifactId: number): Promise<Buffer> {
        if (!await this.ensureAuthenticated()) {
            throw new Error('GitHub authentication is not configured');
        }

        const repo = await this.ensureRepository();
        if (!repo) {
            throw new Error('GitHub repository is not detected');
        }

        try {
            const response = await this.octokit!.actions.downloadArtifact({
                owner: repo.owner,
                repo: repo.repo,
                artifact_id: artifactId,
                archive_format: 'zip'
            });

            const data = response.data as unknown;

            if (Buffer.isBuffer(data)) {
                return data;
            }
            if (data instanceof ArrayBuffer) {
                return Buffer.from(data);
            }
            if (typeof data === 'string') {
                return Buffer.from(data, 'utf8');
            }

            throw new Error('Unsupported artifact download format');
        } catch (error) {
            throw new Error(`Failed to download artifact: ${error}`);
        }
    }

    public async getRecentDeployments(limit: number = 5): Promise<DeploymentSummary[]> {
        const runs = await this.getWorkflowRuns();
        if (!runs.length) {
            return [];
        }

        const selectedRuns = runs.slice(0, limit);

        const summaries = await Promise.all(
            selectedRuns.map(async (run) => {
                const artifacts = await this.getWorkflowRunArtifacts(run.id);
                return {
                    run,
                    artifacts
                } as DeploymentSummary;
            })
        );

        return summaries;
    }

    public async triggerWorkflow(workflowId: string, ref: string, inputs: Record<string, any> = {}): Promise<void> {
        if (!await this.ensureAuthenticated()) return;

        const repo = await this.ensureRepository();
        if (!repo) return;

        try {
            await this.octokit!.actions.createWorkflowDispatch({
                owner: repo.owner,
                repo: repo.repo,
                workflow_id: workflowId,
                ref,
                inputs
            });
        } catch (error) {
            throw new Error(`Failed to trigger workflow: ${error}`);
        }
    }

    public async listWorkflows(): Promise<any[]> {
        if (!await this.ensureAuthenticated()) return [];

        const repo = await this.ensureRepository();
        if (!repo) return [];

        try {
            const response = await this.octokit!.actions.listRepoWorkflows({
                owner: repo.owner,
                repo: repo.repo
            });

            return response.data.workflows;
        } catch (error) {
            console.error('Failed to list workflows:', error);
            return [];
        }
    }

    public async createOrUpdateFile(path: string, content: string, message: string): Promise<void> {
        if (!await this.ensureAuthenticated()) return;

        const repo = await this.ensureRepository();
        if (!repo) return;

        try {
            // Try to get existing file
            let sha: string | undefined;
            try {
                const existing = await this.octokit!.repos.getContent({
                    owner: repo.owner,
                    repo: repo.repo,
                    path
                });

                if ('sha' in existing.data) {
                    sha = existing.data.sha;
                }
            } catch (error) {
                // File doesn't exist, that's fine
            }

            await this.octokit!.repos.createOrUpdateFileContents({
                owner: repo.owner,
                repo: repo.repo,
                path,
                message,
                content: Buffer.from(content).toString('base64'),
                sha
            });
        } catch (error) {
            throw new Error(`Failed to create/update file: ${error}`);
        }
    }

    public async listSecrets(): Promise<Secret[]> {
        if (!await this.ensureAuthenticated()) return [];

        const repo = await this.ensureRepository();
        if (!repo) return [];

        try {
            const response = await this.octokit!.actions.listRepoSecrets({
                owner: repo.owner,
                repo: repo.repo
            });

            return response.data.secrets;
        } catch (error) {
            console.error('Failed to list secrets:', error);
            return [];
        }
    }

    public async createSecret(name: string, value: string): Promise<void> {
        if (!await this.ensureAuthenticated()) return;

        const repo = await this.ensureRepository();
        if (!repo) return;

        try {
            // Get repository public key
            const keyResponse = await this.octokit!.actions.getRepoPublicKey({
                owner: repo.owner,
                repo: repo.repo
            });

            // Encrypt the secret value
            const sodium = require('libsodium-wrappers');
            await sodium.ready;

            const binkey = sodium.from_base64(keyResponse.data.key, sodium.base64_variants.ORIGINAL);
            const binsec = sodium.from_string(value);
            const encBytes = sodium.crypto_box_seal(binsec, binkey);
            const encryptedValue = sodium.to_base64(encBytes, sodium.base64_variants.ORIGINAL);

            await this.octokit!.actions.createOrUpdateRepoSecret({
                owner: repo.owner,
                repo: repo.repo,
                secret_name: name,
                encrypted_value: encryptedValue,
                key_id: keyResponse.data.key_id
            });
        } catch (error) {
            throw new Error(`Failed to create secret: ${error}`);
        }
    }

    public async updateSecret(name: string, value: string): Promise<void> {
        await this.createSecret(name, value); // GitHub API uses same endpoint for create/update
    }

    public async deleteSecret(name: string): Promise<void> {
        if (!await this.ensureAuthenticated()) return;

        const repo = await this.ensureRepository();
        if (!repo) return;

        try {
            await this.octokit!.actions.deleteRepoSecret({
                owner: repo.owner,
                repo: repo.repo,
                secret_name: name
            });
        } catch (error) {
            throw new Error(`Failed to delete secret: ${error}`);
        }
    }

    public async listRunners(): Promise<Runner[]> {
        if (!await this.ensureAuthenticated()) return [];

        const repo = await this.ensureRepository();
        if (!repo) return [];

        try {
            const response = await this.octokit!.actions.listSelfHostedRunnersForRepo({
                owner: repo.owner,
                repo: repo.repo
            });

            return response.data.runners;
        } catch (error) {
            console.error('Failed to list runners:', error);
            return [];
        }
    }

    public async createRunnerRegistrationToken(): Promise<string> {
        if (!await this.ensureAuthenticated()) throw new Error('Not authenticated');

        const repo = await this.ensureRepository();
        if (!repo) throw new Error('No repository configured');

        try {
            const response = await this.octokit!.actions.createRegistrationTokenForRepo({
                owner: repo.owner,
                repo: repo.repo
            });

            return response.data.token;
        } catch (error) {
            throw new Error(`Failed to create registration token: ${error}`);
        }
    }

    public async removeRunner(runnerId: number): Promise<void> {
        if (!await this.ensureAuthenticated()) return;

        const repo = await this.ensureRepository();
        if (!repo) return;

        try {
            await this.octokit!.actions.deleteSelfHostedRunnerFromRepo({
                owner: repo.owner,
                repo: repo.repo,
                runner_id: runnerId
            });
        } catch (error) {
            throw new Error(`Failed to remove runner: ${error}`);
        }
    }

    public getRepository(): GitHubRepository | null {
        return this.repository;
    }
}




