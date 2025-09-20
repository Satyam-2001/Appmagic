import * as vscode from 'vscode';
import { WorkflowService } from '../services/workflow.service';

export class WorkflowItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly contextValue: string,
        public readonly workflow?: any
    ) {
        super(label, collapsibleState);

        if (workflow) {
            this.description = workflow.state;
            this.tooltip = `${workflow.name} - ${workflow.state}`;

            if (workflow.state === 'active') {
                this.iconPath = new vscode.ThemeIcon('play-circle', new vscode.ThemeColor('charts.green'));
            } else {
                this.iconPath = new vscode.ThemeIcon('circle-outline', new vscode.ThemeColor('charts.gray'));
            }

            this.command = {
                command: 'appmagic.openWorkflow',
                title: 'Open Workflow',
                arguments: [workflow]
            };
        } else {
            this.iconPath = new vscode.ThemeIcon('folder');
        }
    }
}

export class WorkflowProvider implements vscode.TreeDataProvider<WorkflowItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<WorkflowItem | undefined | null | void> = new vscode.EventEmitter<WorkflowItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<WorkflowItem | undefined | null | void> = this._onDidChangeTreeData.event;

    constructor(private workflowService: WorkflowService) {}

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: WorkflowItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: WorkflowItem): Promise<WorkflowItem[]> {
        if (!element) {
            // Root level - show workflow categories
            return [
                new WorkflowItem('Active Workflows', vscode.TreeItemCollapsibleState.Expanded, 'activeWorkflows'),
                new WorkflowItem('Templates', vscode.TreeItemCollapsibleState.Collapsed, 'templates'),
                new WorkflowItem('Recent Runs', vscode.TreeItemCollapsibleState.Collapsed, 'recentRuns')
            ];
        }

        switch (element.contextValue) {
            case 'activeWorkflows':
                return await this.getActiveWorkflows();
            case 'templates':
                return this.getTemplates();
            case 'recentRuns':
                return await this.getRecentRuns();
            default:
                return [];
        }
    }

    private async getActiveWorkflows(): Promise<WorkflowItem[]> {
        try {
            const workflows = await this.workflowService.listWorkflows();
            return workflows.map(workflow => new WorkflowItem(
                workflow.name,
                vscode.TreeItemCollapsibleState.None,
                'workflow',
                workflow
            ));
        } catch (error) {
            return [new WorkflowItem('No workflows found', vscode.TreeItemCollapsibleState.None, 'empty')];
        }
    }

    private getTemplates(): WorkflowItem[] {
        const templates = this.workflowService.getTemplates();
        return templates.map(template => new WorkflowItem(
            template.name,
            vscode.TreeItemCollapsibleState.None,
            'template',
            template
        ));
    }

    private async getRecentRuns(): Promise<WorkflowItem[]> {
        // This would be implemented with GitHub API to get recent workflow runs
        // For now, return placeholder
        return [
            new WorkflowItem('Loading...', vscode.TreeItemCollapsibleState.None, 'loading')
        ];
    }
}