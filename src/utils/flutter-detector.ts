import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

export class FlutterProjectDetector {
    public async isFlutterProject(): Promise<boolean> {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            return false;
        }

        for (const folder of workspaceFolders) {
            const pubspecPath = path.join(folder.uri.fsPath, 'pubspec.yaml');
            if (fs.existsSync(pubspecPath)) {
                try {
                    const pubspecContent = fs.readFileSync(pubspecPath, 'utf8');

                    // Check for Flutter dependency
                    if (pubspecContent.includes('flutter:') ||
                        pubspecContent.includes('flutter_test:') ||
                        pubspecContent.includes('sdk: flutter')) {
                        return true;
                    }
                } catch (error) {
                    // Error reading file, continue checking other folders
                    continue;
                }
            }
        }

        return false;
    }

    public async getFlutterProjectInfo(): Promise<{
        name: string;
        version: string;
        description: string;
        dependencies: string[];
        platforms: string[];
    } | null> {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            return null;
        }

        for (const folder of workspaceFolders) {
            const pubspecPath = path.join(folder.uri.fsPath, 'pubspec.yaml');
            if (fs.existsSync(pubspecPath)) {
                try {
                    const pubspecContent = fs.readFileSync(pubspecPath, 'utf8');

                    if (pubspecContent.includes('flutter:')) {
                        const info = this.parsePubspec(pubspecContent);
                        const platforms = await this.detectPlatforms(folder.uri.fsPath);

                        return {
                            ...info,
                            platforms
                        };
                    }
                } catch (error) {
                    continue;
                }
            }
        }

        return null;
    }

    private parsePubspec(content: string): {
        name: string;
        version: string;
        description: string;
        dependencies: string[];
    } {
        const lines = content.split('\\n');
        let name = '';
        let version = '';
        let description = '';
        const dependencies: string[] = [];
        let inDependencies = false;

        for (const line of lines) {
            const trimmed = line.trim();

            if (trimmed.startsWith('name:')) {
                name = trimmed.substring(5).trim();
            } else if (trimmed.startsWith('version:')) {
                version = trimmed.substring(8).trim();
            } else if (trimmed.startsWith('description:')) {
                description = trimmed.substring(12).trim();
            } else if (trimmed === 'dependencies:') {
                inDependencies = true;
            } else if (trimmed === 'dev_dependencies:' || trimmed.startsWith('flutter:')) {
                inDependencies = false;
            } else if (inDependencies && trimmed.includes(':') && !trimmed.startsWith('#')) {
                const depName = trimmed.split(':')[0].trim();
                if (depName) {
                    dependencies.push(depName);
                }
            }
        }

        return { name, version, description, dependencies };
    }

    private async detectPlatforms(projectPath: string): Promise<string[]> {
        const platforms: string[] = [];

        // Check for Android
        const androidPath = path.join(projectPath, 'android');
        if (fs.existsSync(androidPath)) {
            platforms.push('android');
        }

        // Check for iOS
        const iosPath = path.join(projectPath, 'ios');
        if (fs.existsSync(iosPath)) {
            platforms.push('ios');
        }

        // Check for Web
        const webPath = path.join(projectPath, 'web');
        if (fs.existsSync(webPath)) {
            platforms.push('web');
        }

        // Check for macOS
        const macosPath = path.join(projectPath, 'macos');
        if (fs.existsSync(macosPath)) {
            platforms.push('macos');
        }

        // Check for Windows
        const windowsPath = path.join(projectPath, 'windows');
        if (fs.existsSync(windowsPath)) {
            platforms.push('windows');
        }

        // Check for Linux
        const linuxPath = path.join(projectPath, 'linux');
        if (fs.existsSync(linuxPath)) {
            platforms.push('linux');
        }

        return platforms;
    }

    public async hasExistingWorkflows(): Promise<boolean> {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            return false;
        }

        for (const folder of workspaceFolders) {
            const workflowsPath = path.join(folder.uri.fsPath, '.github', 'workflows');
            if (fs.existsSync(workflowsPath)) {
                const files = fs.readdirSync(workflowsPath);
                const ymlFiles = files.filter(file => file.endsWith('.yml') || file.endsWith('.yaml'));
                if (ymlFiles.length > 0) {
                    return true;
                }
            }
        }

        return false;
    }

    public async getWorkflowFiles(): Promise<string[]> {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            return [];
        }

        const workflows: string[] = [];

        for (const folder of workspaceFolders) {
            const workflowsPath = path.join(folder.uri.fsPath, '.github', 'workflows');
            if (fs.existsSync(workflowsPath)) {
                const files = fs.readdirSync(workflowsPath);
                const ymlFiles = files.filter(file => file.endsWith('.yml') || file.endsWith('.yaml'));
                workflows.push(...ymlFiles.map(file => path.join(workflowsPath, file)));
            }
        }

        return workflows;
    }
}