import * as vscode from 'vscode';
import { RunnerService } from '../services/runner.service';

export class RunnerItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly contextValue: string,
        public readonly runner?: any
    ) {
        super(label, collapsibleState);

        if (runner) {
            this.description = `${runner.os} - ${runner.status}`;
            this.tooltip = `${runner.name}\\nOS: ${runner.os}\\nStatus: ${runner.status}\\nBusy: ${runner.busy ? 'Yes' : 'No'}\\nLabels: ${runner.labels.map((l: any) => l.name).join(', ')}`;

            // Set icon based on status
            if (runner.status === 'online') {
                this.iconPath = new vscode.ThemeIcon('vm-active', new vscode.ThemeColor('charts.green'));
            } else if (runner.status === 'offline') {
                this.iconPath = new vscode.ThemeIcon('vm-outline', new vscode.ThemeColor('charts.red'));
            } else {
                this.iconPath = new vscode.ThemeIcon('vm', new vscode.ThemeColor('charts.yellow'));
            }

            this.contextValue = 'runner';
        } else {
            this.iconPath = new vscode.ThemeIcon('folder');
        }
    }
}

export class RunnerProvider implements vscode.TreeDataProvider<RunnerItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<RunnerItem | undefined | null | void> = new vscode.EventEmitter<RunnerItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<RunnerItem | undefined | null | void> = this._onDidChangeTreeData.event;

    constructor(private runnerService: RunnerService) {}

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: RunnerItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: RunnerItem): Promise<RunnerItem[]> {
        if (!element) {
            // Root level - show runner categories
            return [
                new RunnerItem('Active Runners', vscode.TreeItemCollapsibleState.Expanded, 'activeRunners'),
                new RunnerItem('Setup Instructions', vscode.TreeItemCollapsibleState.Collapsed, 'setupInstructions'),
                new RunnerItem('Requirements', vscode.TreeItemCollapsibleState.Collapsed, 'requirements')
            ];
        }

        switch (element.contextValue) {
            case 'activeRunners':
                return await this.getActiveRunners();
            case 'setupInstructions':
                return this.getSetupInstructions();
            case 'requirements':
                return this.getRequirements();
            default:
                return [];
        }
    }

    private async getActiveRunners(): Promise<RunnerItem[]> {
        try {
            const runners = await this.runnerService.listRunners();

            if (runners.length === 0) {
                return [new RunnerItem('No runners configured', vscode.TreeItemCollapsibleState.None, 'empty')];
            }

            return runners.map(runner => new RunnerItem(
                runner.name,
                vscode.TreeItemCollapsibleState.None,
                'runner',
                runner
            ));
        } catch (error) {
            return [new RunnerItem('Failed to load runners', vscode.TreeItemCollapsibleState.None, 'error')];
        }
    }

    private getSetupInstructions(): RunnerItem[] {
        return [
            new RunnerItem('Add New Runner', vscode.TreeItemCollapsibleState.None, 'addRunner'),
            new RunnerItem('View Setup Guide', vscode.TreeItemCollapsibleState.None, 'setupGuide'),
            new RunnerItem('Download Runner', vscode.TreeItemCollapsibleState.None, 'downloadRunner')
        ];
    }

    private getRequirements(): RunnerItem[] {
        const requirements = this.runnerService.getRunnerRequirements();

        return requirements.map(category => {
            const item = new RunnerItem(
                category.category,
                vscode.TreeItemCollapsibleState.Collapsed,
                'requirementCategory'
            );

            item.tooltip = category.items.join('\\n');
            item.iconPath = new vscode.ThemeIcon('checklist');

            return item;
        });
    }
}