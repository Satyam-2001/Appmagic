import * as vscode from 'vscode';
import { GitHubService, Runner } from './github.service';

export class RunnerService {
    constructor(private githubService: GitHubService) {}

    public async listRunners(): Promise<Runner[]> {
        return await this.githubService.listRunners();
    }

    public async createRunner(name: string, labels: string[]): Promise<void> {
        try {
            const token = await this.githubService.createRunnerRegistrationToken();
            const repo = this.githubService.getRepository();

            if (!repo) {
                throw new Error('No repository configured');
            }

            // Generate runner setup instructions
            const instructions = this.generateRunnerInstructions(repo.fullName, token, name, labels);

            // Show instructions in a new document
            const doc = await vscode.workspace.openTextDocument({
                content: instructions,
                language: 'markdown'
            });

            await vscode.window.showTextDocument(doc);

            vscode.window.showInformationMessage(
                'Runner registration token generated! Follow the instructions in the opened document.',
                'Copy Token'
            ).then(selection => {
                if (selection === 'Copy Token') {
                    vscode.env.clipboard.writeText(token);
                    vscode.window.showInformationMessage('Registration token copied to clipboard!');
                }
            });

        } catch (error) {
            throw new Error(`Failed to create runner: ${error}`);
        }
    }

    public async removeRunner(runnerName: string): Promise<void> {
        const runners = await this.listRunners();
        const runner = runners.find(r => r.name === runnerName);

        if (!runner) {
            throw new Error(`Runner '${runnerName}' not found`);
        }

        await this.githubService.removeRunner(runner.id);
    }

    private generateRunnerInstructions(repoFullName: string, token: string, name: string, labels: string[]): string {
        return `# GitHub Actions Self-Hosted Runner Setup

## Runner Details
- **Repository**: ${repoFullName}
- **Runner Name**: ${name}
- **Labels**: ${labels.join(', ')}
- **Registration Token**: \`${token}\`

## Setup Instructions

### 1. Download and Extract Runner

#### macOS/Linux:
\`\`\`bash
# Create a folder
mkdir actions-runner && cd actions-runner

# Download the latest runner package
curl -o actions-runner-osx-x64-2.311.0.tar.gz -L https://github.com/actions/runner/releases/download/v2.311.0/actions-runner-osx-x64-2.311.0.tar.gz

# Extract the installer
tar xzf ./actions-runner-osx-x64-2.311.0.tar.gz
\`\`\`

#### Windows:
\`\`\`powershell
# Create a folder under the drive root
mkdir C:\\actions-runner ; cd C:\\actions-runner

# Download the latest runner package
Invoke-WebRequest -Uri https://github.com/actions/runner/releases/download/v2.311.0/actions-runner-win-x64-2.311.0.zip -OutFile actions-runner-win-x64-2.311.0.zip

# Extract the installer
Add-Type -AssemblyName System.IO.Compression.FileSystem ; [System.IO.Compression.ZipFile]::ExtractToDirectory("$PWD\\actions-runner-win-x64-2.311.0.zip", "$PWD")
\`\`\`

### 2. Configure the Runner

#### macOS/Linux:
\`\`\`bash
# Create the runner and start the configuration experience
./config.sh --url https://github.com/${repoFullName} --token ${token} --name ${name} --labels ${labels.join(',')}

# Run the runner
./run.sh
\`\`\`

#### Windows:
\`\`\`powershell
# Create the runner and start the configuration experience
.\\config.cmd --url https://github.com/${repoFullName} --token ${token} --name ${name} --labels ${labels.join(',')}

# Run the runner
.\\run.cmd
\`\`\`

### 3. Install Flutter and Dependencies

Make sure the runner machine has:
- Flutter SDK installed and in PATH
- Android SDK (for Android builds)
- Xcode (for iOS builds on macOS)
- Java JDK 11 or higher
- Git

### 4. Optional: Run as Service

#### macOS/Linux:
\`\`\`bash
sudo ./svc.sh install
sudo ./svc.sh start
\`\`\`

#### Windows (Run as Administrator):
\`\`\`powershell
.\\svc.sh install
.\\svc.sh start
\`\`\`

## Notes

- The registration token expires after 1 hour
- The runner will appear in the GitHub repository settings once configured
- Make sure the runner machine has all necessary build tools installed
- For security, avoid running the runner as root/administrator unless necessary

## Troubleshooting

If you encounter issues:

1. Check the runner logs in the \`_diag\` folder
2. Ensure all required tools are installed and in PATH
3. Verify network connectivity to GitHub
4. Check repository permissions for the runner

For more information, visit: https://docs.github.com/en/actions/hosting-your-own-runners/adding-self-hosted-runners
`;
    }

    public getRunnerRequirements(): { category: string; items: string[] }[] {
        return [
            {
                category: 'Operating System',
                items: [
                    'macOS 10.15+ (for iOS builds)',
                    'Ubuntu 20.04+ or Windows Server 2019+',
                    'x64 architecture'
                ]
            },
            {
                category: 'Flutter Development',
                items: [
                    'Flutter SDK (stable channel recommended)',
                    'Dart SDK (included with Flutter)',
                    'Git version control'
                ]
            },
            {
                category: 'Android Development',
                items: [
                    'Android SDK',
                    'Android SDK Build-Tools',
                    'Java JDK 11 or higher',
                    'Android SDK Command-line Tools'
                ]
            },
            {
                category: 'iOS Development (macOS only)',
                items: [
                    'Xcode 13.0+',
                    'iOS SDK',
                    'CocoaPods',
                    'Valid Apple Developer certificates'
                ]
            },
            {
                category: 'Additional Tools',
                items: [
                    'Node.js (for web builds)',
                    'Chrome or Chromium (for web testing)',
                    'Firebase CLI (for deployments)',
                    'Fastlane (for app store deployments)'
                ]
            }
        ];
    }
}