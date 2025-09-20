import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as yaml from 'yaml';
import { GitHubService } from './github.service';

export interface WorkflowTemplate {
    name: string;
    description: string;
    platforms: string[];
    template: string;
}

export interface WorkflowConfig {
    name: string;
    triggers: {
        push?: {
        branches?: string[];
        tags?: string[];
    };
        pull_request?: {
            branches?: string[];
        };
        workflow_dispatch?: {
            inputs?: Record<string, any>;
        };
        schedule?: {
            cron: string;
        }[];
    };
    platforms: {
        android: {
            enabled: boolean;
            buildType: 'debug' | 'release';
            flavor?: string;
            signing?: {
                keystore: string;
                keystorePassword: string;
                keyAlias: string;
                keyPassword: string;
            };
        };
        ios: {
            enabled: boolean;
            buildType: 'debug' | 'release';
            scheme?: string;
            exportMethod?: 'app-store' | 'ad-hoc' | 'development' | 'enterprise';
            signing?: {
                certificateId: string;
                provisioningProfile: string;
            };
        };
        web: {
            enabled: boolean;
            baseHref?: string;
        };
    };
    environment: {
        flutterVersion?: string;
        dartVersion?: string;
        nodeVersion?: string;
        javaVersion?: string;
        xcodeVersion?: string;
    };
    secrets: string[];
    artifacts: {
        enabled: boolean;
        retention: number;
        paths: string[];
    };
    notifications: {
        slack?: {
            webhook: string;
            channels: string[];
        };
        email?: {
            recipients: string[];
        };
    };
    postBuild?: {
        testCommand?: string;
        deployCommand?: string;
        publishToStores?: boolean;
    };
}

export class WorkflowService {
    private templates: WorkflowTemplate[] = [];

    constructor(private githubService: GitHubService) {
        this.loadTemplates();
    }

    private loadTemplates(): void {
        this.templates = [
            {
                name: 'Flutter Basic',
                description: 'Basic Flutter build workflow for Android and iOS',
                platforms: ['android', 'ios'],
                template: this.getBasicFlutterTemplate()
            },
            {
                name: 'Flutter Android Only',
                description: 'Android-only Flutter build with Play Store deployment',
                platforms: ['android'],
                template: this.getAndroidOnlyTemplate()
            },
            {
                name: 'Flutter iOS Only',
                description: 'iOS-only Flutter build with App Store deployment',
                platforms: ['ios'],
                template: this.getIOSOnlyTemplate()
            },
            {
                name: 'Flutter Web',
                description: 'Flutter web build and deployment',
                platforms: ['web'],
                template: this.getWebTemplate()
            },
            {
                name: 'Flutter Full Stack',
                description: 'Complete workflow with Android, iOS, Web, and testing',
                platforms: ['android', 'ios', 'web'],
                template: this.getFullStackTemplate()
            }
        ];
    }

    public getTemplates(): WorkflowTemplate[] {
        return this.templates;
    }

    public async initializeProject(): Promise<void> {
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            throw new Error('No workspace folder found');
        }

        const projectPath = workspaceFolder.uri.fsPath;
        const workflowsPath = path.join(projectPath, '.github', 'workflows');

        // Create .github/workflows directory if it doesn't exist
        if (!fs.existsSync(workflowsPath)) {
            fs.mkdirSync(workflowsPath, { recursive: true });
        }

        // Create a basic appmagic.yml configuration
        const configPath = path.join(projectPath, 'appmagic.yml');
        if (!fs.existsSync(configPath)) {
            const defaultConfig = this.getDefaultConfig();
            fs.writeFileSync(configPath, yaml.stringify(defaultConfig));
        }

        // Create .vscode/launch.json for debugging
        const vscodeDir = path.join(projectPath, '.vscode');
        if (!fs.existsSync(vscodeDir)) {
            fs.mkdirSync(vscodeDir);
        }

        const launchPath = path.join(vscodeDir, 'launch.json');
        if (!fs.existsSync(launchPath)) {
            const launchConfig = this.getLaunchConfig();
            fs.writeFileSync(launchPath, JSON.stringify(launchConfig, null, 2));
        }
    }

    public async generateWorkflow(config: WorkflowConfig): Promise<string> {
        const template = this.selectTemplate(config);
        return this.processTemplate(template, config);
    }

    public async deployWorkflow(config?: WorkflowConfig): Promise<void> {
        if (!config) {
            // Load config from appmagic.yml
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
            if (!workspaceFolder) {
                throw new Error('No workspace folder found');
            }

            const configPath = path.join(workspaceFolder.uri.fsPath, 'appmagic.yml');
            if (fs.existsSync(configPath)) {
                const configContent = fs.readFileSync(configPath, 'utf8');
                config = yaml.parse(configContent);
            } else {
                throw new Error('No workflow configuration found. Please configure a workflow first.');
            }
        }

        const workflowContent = await this.generateWorkflow(config!);
        const workflowFileName = `${config!.name.toLowerCase().replace(/\\s+/g, '-')}.yml`;

        await this.githubService.createOrUpdateFile(
            `.github/workflows/${workflowFileName}`,
            workflowContent,
            `Add/Update ${config!.name} workflow`
        );
    }

    public async listWorkflows(): Promise<any[]> {
        return await this.githubService.listWorkflows();
    }

    public async triggerWorkflow(workflowName: string, ref: string, inputs: Record<string, any> = {}): Promise<void> {
        const workflows = await this.listWorkflows();
        const workflow = workflows.find(w => w.name === workflowName);

        if (!workflow) {
            throw new Error(`Workflow '${workflowName}' not found`);
        }

        await this.githubService.triggerWorkflow(workflow.id.toString(), ref, inputs);
    }

    private selectTemplate(config: WorkflowConfig): string {
        const enabledPlatforms = Object.keys(config.platforms).filter(
            platform => config.platforms[platform as keyof typeof config.platforms].enabled
        );

        if (enabledPlatforms.length === 0) {
            return this.getBasicFlutterTemplate();
        }

        if (enabledPlatforms.length === 1) {
            const platform = enabledPlatforms[0];
            switch (platform) {
                case 'android':
                    return this.getAndroidOnlyTemplate();
                case 'ios':
                    return this.getIOSOnlyTemplate();
                case 'web':
                    return this.getWebTemplate();
                default:
                    return this.getBasicFlutterTemplate();
            }
        }

        if (enabledPlatforms.length === 3) {
            return this.getFullStackTemplate();
        }

        return this.getBasicFlutterTemplate();
    }

    private processTemplate(template: string, config: WorkflowConfig): string {
        let processed = template;

        // Replace placeholders
        processed = processed.replace(/{{WORKFLOW_NAME}}/g, config.name);
        processed = processed.replace(/{{FLUTTER_VERSION}}/g, config.environment.flutterVersion || 'stable');
        processed = processed.replace(/{{JAVA_VERSION}}/g, config.environment.javaVersion || '11');
        processed = processed.replace(/{{NODE_VERSION}}/g, config.environment.nodeVersion || '18');

        // Process triggers
        const triggers = this.generateTriggers(config.triggers);
        processed = processed.replace('{{TRIGGERS}}', triggers);

        // Process secrets
        const secretsSection = config.secrets.length > 0
            ? config.secrets.map(secret => `        ${secret}: \${{ secrets.${secret} }}`).join('\n')
            : '';
        processed = processed.replace('{{SECRETS}}', secretsSection);

        // Process platform-specific configurations
        if (config.platforms.android.enabled) {
            processed = this.processAndroidConfig(processed, config.platforms.android);
        }

        if (config.platforms.ios.enabled) {
            processed = this.processIOSConfig(processed, config.platforms.ios);
        }

        if (config.platforms.web.enabled) {
            processed = this.processWebConfig(processed, config.platforms.web);
        }

        return processed;
    }

    private generateTriggers(triggers: WorkflowConfig['triggers']): string {
        const triggerLines: string[] = ['on:'];

        if (triggers.push) {
            triggerLines.push('  push:');
            const pushBranches = triggers.push.branches ?? [];
            const pushTags = triggers.push.tags ?? [];
            if (pushBranches.length) {
                triggerLines.push(`    branches: [${pushBranches.map((b) => `"${b}"`).join(', ')}]`);
            }
            if (pushTags.length) {
                triggerLines.push(`    tags: [${pushTags.map((t) => `"${t}"`).join(', ')}]`);
            }
            if (!pushBranches.length && !pushTags.length) {
                triggerLines.push('    branches: []');
            }
        }

        if (triggers.pull_request) {
            triggerLines.push('  pull_request:');
            const pullBranches = triggers.pull_request.branches ?? [];
            if (pullBranches.length) {
                triggerLines.push(`    branches: [${pullBranches.map((b) => `"${b}"`).join(', ')}]`);
            }
        }

        if (triggers.workflow_dispatch) {
            triggerLines.push('  workflow_dispatch:');
            if (triggers.workflow_dispatch.inputs) {
                triggerLines.push('    inputs:');
                Object.entries(triggers.workflow_dispatch.inputs).forEach(([key, value]) => {
                    triggerLines.push(`      ${key}:`);
                    if (typeof value === 'object') {
                        Object.entries(value).forEach(([prop, val]) => {
                            triggerLines.push(`        ${prop}: ${JSON.stringify(val)}`);
                        });
                    }
                });
            }
        }

        if (triggers.schedule) {
            triggerLines.push('  schedule:');
            triggers.schedule.forEach((schedule) => {
                triggerLines.push(`    - cron: "${schedule.cron}"`);
            });
        }

        return triggerLines.join('\n');
    }

    private processAndroidConfig(template: string, config: WorkflowConfig['platforms']['android']): string {
        let processed = template;

        processed = processed.replace('{{ANDROID_BUILD_TYPE}}', config.buildType);
        processed = processed.replace('{{ANDROID_FLAVOR}}', config.flavor || '');

        if (config.signing) {
            const signingConfig = `
        KEYSTORE_PATH: \${{ secrets.${config.signing.keystore} }}
        KEYSTORE_PASSWORD: \${{ secrets.${config.signing.keystorePassword} }}
        KEY_ALIAS: \${{ secrets.${config.signing.keyAlias} }}
        KEY_PASSWORD: \${{ secrets.${config.signing.keyPassword} }}`;
            processed = processed.replace('{{ANDROID_SIGNING}}', signingConfig);
        } else {
            processed = processed.replace('{{ANDROID_SIGNING}}', '');
        }

        return processed;
    }

    private processIOSConfig(template: string, config: WorkflowConfig['platforms']['ios']): string {
        let processed = template;

        processed = processed.replace('{{IOS_BUILD_TYPE}}', config.buildType);
        processed = processed.replace('{{IOS_SCHEME}}', config.scheme || 'Runner');
        processed = processed.replace('{{IOS_EXPORT_METHOD}}', config.exportMethod || 'development');

        return processed;
    }

    private processWebConfig(template: string, config: WorkflowConfig['platforms']['web']): string {
        let processed = template;

        processed = processed.replace('{{WEB_BASE_HREF}}', config.baseHref || '/');

        return processed;
    }

    private getDefaultConfig(): any {
        return {
            name: 'Flutter CI/CD',
            triggers: {
                push: {
                    branches: ['main', 'develop']
                },
                pull_request: {
                    branches: ['main']
                },
                workflow_dispatch: {}
            },
            platforms: {
                android: {
                    enabled: true,
                    buildType: 'release'
                },
                ios: {
                    enabled: true,
                    buildType: 'release'
                },
                web: {
                    enabled: false
                }
            },
            environment: {
                flutterVersion: 'stable',
                javaVersion: '11'
            },
            secrets: [],
            artifacts: {
                enabled: true,
                retention: 7,
                paths: ['build/app/outputs/flutter-apk/*.apk', 'build/ios/ipa/*.ipa']
            },
            notifications: {},
            postBuild: {}
        };
    }

    private getLaunchConfig(): any {
        return {
            version: '0.2.0',
            configurations: [
                {
                    name: 'Debug Flutter',
                    type: 'dart',
                    request: 'launch',
                    program: 'lib/main.dart'
                },
                {
                    name: 'Profile Flutter',
                    type: 'dart',
                    request: 'launch',
                    program: 'lib/main.dart',
                    flutterMode: 'profile'
                }
            ]
        };
    }

    private getBasicFlutterTemplate(): string {
        return `name: {{WORKFLOW_NAME}}

{{TRIGGERS}}

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
    - uses: actions/checkout@v4

    - name: Setup Java
      uses: actions/setup-java@v4
      with:
        distribution: 'zulu'
        java-version: '{{JAVA_VERSION}}'

    - name: Setup Flutter
      uses: subosito/flutter-action@v2
      with:
        flutter-version: '{{FLUTTER_VERSION}}'
        cache: true

    - name: Install dependencies
      run: flutter pub get

    - name: Run tests
      run: flutter test

    - name: Build Android APK
      run: flutter build apk --release
      env:
{{SECRETS}}
{{ANDROID_SIGNING}}

    - name: Upload Android artifacts
      uses: actions/upload-artifact@v4
      with:
        name: android-apk
        path: build/app/outputs/flutter-apk/*.apk`;
    }

    private getAndroidOnlyTemplate(): string {
        return `name: {{WORKFLOW_NAME}}

{{TRIGGERS}}

jobs:
  build-android:
    runs-on: ubuntu-latest

    steps:
    - uses: actions/checkout@v4

    - name: Setup Java
      uses: actions/setup-java@v4
      with:
        distribution: 'zulu'
        java-version: '{{JAVA_VERSION}}'

    - name: Setup Flutter
      uses: subosito/flutter-action@v2
      with:
        flutter-version: '{{FLUTTER_VERSION}}'
        cache: true

    - name: Install dependencies
      run: flutter pub get

    - name: Run tests
      run: flutter test

    - name: Build Android {{ANDROID_BUILD_TYPE}}
      run: flutter build apk --{{ANDROID_BUILD_TYPE}}{{ANDROID_FLAVOR}}
      env:
{{SECRETS}}
{{ANDROID_SIGNING}}

    - name: Upload Android artifacts
      uses: actions/upload-artifact@v4
      with:
        name: android-apk
        path: build/app/outputs/flutter-apk/*.apk

    - name: Deploy to Play Store
      if: github.ref == 'refs/heads/main'
      uses: r0adkll/upload-google-play@v1
      with:
        serviceAccountJsonPlainText: \${{ secrets.GOOGLE_PLAY_SERVICE_ACCOUNT }}
        packageName: com.example.app
        releaseFiles: build/app/outputs/flutter-apk/app-release.apk
        track: production`;
    }

    private getIOSOnlyTemplate(): string {
        return `name: {{WORKFLOW_NAME}}

{{TRIGGERS}}

jobs:
  build-ios:
    runs-on: macos-latest

    steps:
    - uses: actions/checkout@v4

    - name: Setup Flutter
      uses: subosito/flutter-action@v2
      with:
        flutter-version: '{{FLUTTER_VERSION}}'
        cache: true

    - name: Install dependencies
      run: flutter pub get

    - name: Run tests
      run: flutter test

    - name: Build iOS {{IOS_BUILD_TYPE}}
      run: |
        flutter build ios --{{IOS_BUILD_TYPE}} --no-codesign
        cd ios
        xcodebuild -workspace Runner.xcworkspace -scheme {{IOS_SCHEME}} -configuration {{IOS_BUILD_TYPE}} -archivePath build/Runner.xcarchive archive
        xcodebuild -exportArchive -archivePath build/Runner.xcarchive -exportPath build/Runner.ipa -exportOptionsPlist ExportOptions.plist
      env:
{{SECRETS}}

    - name: Upload iOS artifacts
      uses: actions/upload-artifact@v4
      with:
        name: ios-ipa
        path: ios/build/Runner.ipa/*.ipa`;
    }

    private getWebTemplate(): string {
        return `name: {{WORKFLOW_NAME}}

{{TRIGGERS}}

jobs:
  build-web:
    runs-on: ubuntu-latest

    steps:
    - uses: actions/checkout@v4

    - name: Setup Flutter
      uses: subosito/flutter-action@v2
      with:
        flutter-version: '{{FLUTTER_VERSION}}'
        cache: true

    - name: Install dependencies
      run: flutter pub get

    - name: Run tests
      run: flutter test

    - name: Build Web
      run: flutter build web --base-href={{WEB_BASE_HREF}}
      env:
{{SECRETS}}

    - name: Deploy to GitHub Pages
      if: github.ref == 'refs/heads/main'
      uses: peaceiris/actions-gh-pages@v3
      with:
        github_token: \${{ secrets.GITHUB_TOKEN }}
        publish_dir: ./build/web`;
    }

    private getFullStackTemplate(): string {
        return `name: {{WORKFLOW_NAME}}

{{TRIGGERS}}

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v4
    - name: Setup Flutter
      uses: subosito/flutter-action@v2
      with:
        flutter-version: '{{FLUTTER_VERSION}}'
        cache: true
    - name: Install dependencies
      run: flutter pub get
    - name: Run tests
      run: flutter test

  build-android:
    needs: test
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v4
    - name: Setup Java
      uses: actions/setup-java@v4
      with:
        distribution: 'zulu'
        java-version: '{{JAVA_VERSION}}'
    - name: Setup Flutter
      uses: subosito/flutter-action@v2
      with:
        flutter-version: '{{FLUTTER_VERSION}}'
        cache: true
    - name: Install dependencies
      run: flutter pub get
    - name: Build Android
      run: flutter build apk --release
      env:
{{SECRETS}}
{{ANDROID_SIGNING}}
    - name: Upload Android artifacts
      uses: actions/upload-artifact@v4
      with:
        name: android-apk
        path: build/app/outputs/flutter-apk/*.apk

  build-ios:
    needs: test
    runs-on: macos-latest
    steps:
    - uses: actions/checkout@v4
    - name: Setup Flutter
      uses: subosito/flutter-action@v2
      with:
        flutter-version: '{{FLUTTER_VERSION}}'
        cache: true
    - name: Install dependencies
      run: flutter pub get
    - name: Build iOS
      run: flutter build ios --release --no-codesign
      env:
{{SECRETS}}
    - name: Upload iOS artifacts
      uses: actions/upload-artifact@v4
      with:
        name: ios-app
        path: build/ios/iphoneos/*.app

  build-web:
    needs: test
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v4
    - name: Setup Flutter
      uses: subosito/flutter-action@v2
      with:
        flutter-version: '{{FLUTTER_VERSION}}'
        cache: true
    - name: Install dependencies
      run: flutter pub get
    - name: Build Web
      run: flutter build web --base-href={{WEB_BASE_HREF}}
      env:
{{SECRETS}}
    - name: Upload Web artifacts
      uses: actions/upload-artifact@v4
      with:
        name: web-build
        path: build/web/`;
    }
}






