import * as vscode from 'vscode';
import { SecretsService } from '../services/secrets.service';

export class SecretItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly contextValue: string,
        public readonly secret?: any
    ) {
        super(label, collapsibleState);

        if (secret) {
            this.description = this.formatDate(secret.updated_at);
            this.tooltip = `${secret.name}\\nLast updated: ${new Date(secret.updated_at).toLocaleString()}`;
            this.iconPath = new vscode.ThemeIcon('key', new vscode.ThemeColor('charts.purple'));

            this.contextValue = 'secret';
        } else {
            this.iconPath = new vscode.ThemeIcon('folder');
        }
    }

    private formatDate(dateString: string): string {
        const date = new Date(dateString);
        return date.toLocaleDateString();
    }
}

export class SecretsProvider implements vscode.TreeDataProvider<SecretItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<SecretItem | undefined | null | void> = new vscode.EventEmitter<SecretItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<SecretItem | undefined | null | void> = this._onDidChangeTreeData.event;

    constructor(private secretsService: SecretsService) {}

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: SecretItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: SecretItem): Promise<SecretItem[]> {
        if (!element) {
            // Root level - show secret categories
            return [
                new SecretItem('Repository Secrets', vscode.TreeItemCollapsibleState.Expanded, 'repoSecrets'),
                new SecretItem('Common Secrets', vscode.TreeItemCollapsibleState.Collapsed, 'commonSecrets')
            ];
        }

        switch (element.contextValue) {
            case 'repoSecrets':
                return await this.getRepositorySecrets();
            case 'commonSecrets':
                return this.getCommonSecrets();
            default:
                return [];
        }
    }

    private async getRepositorySecrets(): Promise<SecretItem[]> {
        try {
            const secrets = await this.secretsService.listSecrets();

            if (secrets.length === 0) {
                return [new SecretItem('No secrets configured', vscode.TreeItemCollapsibleState.None, 'empty')];
            }

            return secrets.map(secret => new SecretItem(
                secret.name,
                vscode.TreeItemCollapsibleState.None,
                'secret',
                secret
            ));
        } catch (error) {
            return [new SecretItem('Failed to load secrets', vscode.TreeItemCollapsibleState.None, 'error')];
        }
    }

    private getCommonSecrets(): SecretItem[] {
        const commonSecrets = this.secretsService.getCommonSecrets();

        return commonSecrets.map(secret => {
            const item = new SecretItem(
                secret.name,
                vscode.TreeItemCollapsibleState.None,
                'commonSecret'
            );

            item.description = secret.required ? 'Required' : 'Optional';
            item.tooltip = secret.description;
            item.iconPath = new vscode.ThemeIcon(
                secret.required ? 'star-full' : 'star-empty',
                new vscode.ThemeColor(secret.required ? 'charts.orange' : 'charts.gray')
            );

            return item;
        });
    }
}