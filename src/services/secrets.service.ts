import { GitHubService, Secret } from './github.service';

export class SecretsService {
    constructor(private githubService: GitHubService) {}

    public async listSecrets(): Promise<Secret[]> {
        return await this.githubService.listSecrets();
    }

    public async createSecret(name: string, value: string): Promise<void> {
        await this.githubService.createSecret(name, value);
    }

    public async updateSecret(name: string, value: string): Promise<void> {
        await this.githubService.updateSecret(name, value);
    }

    public async deleteSecret(name: string): Promise<void> {
        await this.githubService.deleteSecret(name);
    }

    public getCommonSecrets(): { name: string; description: string; required: boolean }[] {
        return [
            {
                name: 'ANDROID_KEYSTORE',
                description: 'Base64 encoded Android keystore file',
                required: false
            },
            {
                name: 'ANDROID_KEYSTORE_PASSWORD',
                description: 'Password for Android keystore',
                required: false
            },
            {
                name: 'ANDROID_KEY_ALIAS',
                description: 'Android key alias',
                required: false
            },
            {
                name: 'ANDROID_KEY_PASSWORD',
                description: 'Android key password',
                required: false
            },
            {
                name: 'IOS_CERTIFICATE',
                description: 'Base64 encoded iOS certificate',
                required: false
            },
            {
                name: 'IOS_PROVISIONING_PROFILE',
                description: 'Base64 encoded iOS provisioning profile',
                required: false
            },
            {
                name: 'IOS_CERTIFICATE_PASSWORD',
                description: 'iOS certificate password',
                required: false
            },
            {
                name: 'GOOGLE_PLAY_SERVICE_ACCOUNT',
                description: 'Google Play Console service account JSON',
                required: false
            },
            {
                name: 'APP_STORE_CONNECT_API_KEY',
                description: 'App Store Connect API key',
                required: false
            },
            {
                name: 'SLACK_WEBHOOK_URL',
                description: 'Slack webhook URL for notifications',
                required: false
            },
            {
                name: 'FIREBASE_TOKEN',
                description: 'Firebase CLI token for deployment',
                required: false
            }
        ];
    }
}