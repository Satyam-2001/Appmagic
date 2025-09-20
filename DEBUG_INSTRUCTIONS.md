# Running the VS Code Extension in Debug Mode

## Prerequisites
- VS Code installed
- Node.js and pnpm installed
- Extension dependencies installed (`pnpm install`)
- Extension compiled (`pnpm run compile`)

## Method 1: Using VS Code UI (Recommended)

1. **Open the extension folder in VS Code:**
   ```bash
   code C:\Users\lenovo\Documents\Projects\Aapmagic\packages\vscode-extension
   ```

2. **Press F5 or use Run > Start Debugging**
   - This will open a new VS Code window titled "[Extension Development Host]"
   - The extension will be loaded in this new window

3. **Test the extension:**
   - Open a Flutter project in the Extension Development Host window
   - Look for the Aapmagic icon in the activity bar (left sidebar)
   - Check the status bar for the Aapmagic button
   - Open Command Palette (Ctrl+Shift+P) and search for "Aapmagic" commands

## Method 2: Using Command Line

```bash
# Navigate to the extension directory
cd C:\Users\lenovo\Documents\Projects\Aapmagic\packages\vscode-extension

# Compile the extension
pnpm run compile

# Launch VS Code with the extension
code --extensionDevelopmentPath=. --inspect-extensions=9229
```

## Method 3: Watch Mode (For Development)

1. **Start the watch task:**
   ```bash
   pnpm run watch
   ```

2. **In VS Code:**
   - Press F5 to launch the Extension Development Host
   - Any changes to TypeScript files will auto-compile
   - Reload the Extension Development Host window (Ctrl+R) to see changes

## Available Commands in Debug Mode

Once the extension is running, you can test these commands:

1. **Command Palette (Ctrl+Shift+P):**
   - `Aapmagic: Initialize Project`
   - `Aapmagic: Configure Workflow`
   - `Aapmagic: Manage Secrets`
   - `Aapmagic: Manage Runners`
   - `Aapmagic: Trigger Build`
   - `Aapmagic: View Build History`
   - `Aapmagic: Deploy Workflow`

2. **Activity Bar:**
   - Click the Aapmagic icon (rocket) to see tree views:
     - Workflows
     - Builds
     - Secrets
     - Runners

3. **Status Bar:**
   - Look for "🚀 Aapmagic" button (appears when Flutter project is detected)

## Debugging Tips

### View Extension Output
1. In the Extension Development Host window:
   - Open Output panel (View > Output)
   - Select "Extension Host" from dropdown
   - Look for console.log messages from the extension

### Set Breakpoints
1. In the main VS Code window (not the Extension Development Host):
   - Open any TypeScript file in `src/`
   - Click in the gutter to set breakpoints
   - Debug will pause at breakpoints

### Check for Errors
1. In Extension Development Host:
   - Open Developer Tools (Help > Toggle Developer Tools)
   - Check Console tab for errors
   - Check Network tab for API calls

### Test with a Flutter Project
1. Create or open a Flutter project in the Extension Development Host
2. The extension should auto-detect it via `pubspec.yaml`
3. You should see:
   - Welcome notification
   - Status bar item
   - Tree views populated

## Common Issues and Solutions

### Extension not activating
- Ensure `pubspec.yaml` exists in workspace
- Check activation events in package.json
- Look for errors in Extension Host output

### Commands not appearing
- Reload window (Ctrl+R in Extension Development Host)
- Check that extension compiled successfully
- Verify command IDs match in package.json and extension.ts

### GitHub API not working
- You'll need to configure a GitHub token first
- Use command: `Aapmagic: Configure GitHub Token`
- Token needs repo and workflow permissions

### Tree views empty
- Ensure GitHub token is configured
- Check you have a git repository
- Look for API errors in console

## Hot Reload During Development

1. Make code changes in the main VS Code window
2. Save the file (if using watch mode, it auto-compiles)
3. In Extension Development Host window:
   - Press Ctrl+R to reload
   - Or use Command Palette > "Developer: Reload Window"

## Testing the Workflow Configuration UI

1. Run command: `Aapmagic: Configure Workflow`
2. A webview panel should open with the configuration UI
3. Test the form interactions:
   - Switch between tabs
   - Select templates
   - Configure platforms
   - Preview YAML output

## Packaging for Distribution

Once testing is complete:
```bash
# Install vsce globally
npm install -g vsce

# Package the extension
vsce package

# This creates: appmagic-flutter-actions-0.1.0.vsix
```

## Next Steps

1. Test all commands with a real Flutter project
2. Configure a GitHub token and test API integration
3. Try creating and deploying a workflow
4. Test secret management features
5. Set up a self-hosted runner