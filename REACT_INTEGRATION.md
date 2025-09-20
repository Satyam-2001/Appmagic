# React Webview Integration

This extension now renders its workflow configuration experience through a Vite-powered React application.

## Architecture Overview

```
src/webview/
  app/
    App.tsx                 # Top-level composition for providers and the workflow screen
    bridge.ts               # VS Code message bridge (request/response abstraction)
    providers/              # React context providers (theme, query client, VS Code)
    theme/                  # MUI theme tuned for the glassmorphic UI
  features/
    workflow/
      components/           # Modular UI pieces (layout, steps, cards)
      hooks/                # Form + command hooks
      schema.ts             # Zod schema + default form values
      index.ts              # Public exports for the feature
  bootstrap.tsx             # Webview entry used by Vite
```

Key improvements:

- **Vite bundle** with a single `index.js` output in `out/webview` (library/iife mode).
- **VSCodeBridge** utility centralises message passing and promise-based responses.
- **Modular workflow feature**: each form section lives in `components/steps`, with layout helpers in `components/partials`.
- **Theme + styling**: a custom MUI theme that mirrors Vercel-inspired visuals while staying VS Code friendly.

## Build Commands

```bash
pnpm run build-webview   # vite build --config vite.webview.config.ts
pnpm run watch-webview   # vite build --watch (for iterative work)
```

## Panel Integration

`workflow-config.panel.ts` now:

- Posts `workflowSaved` / `workflowSaveFailed` acknowledgements back to React.
- Injects a minimal body reset so the glass UI renders correctly while keeping CSP strict.
- Supplies initial data through `window.initialData` for the bridge to hydrate the form.

## Development Tips

- Use `pnpm run watch` (tsc) and `pnpm run watch-webview` in parallel during development.
- Components favour CSS Grid over MUI `Grid` to avoid type friction and keep layout lean.
- `WorkflowConfigurator` exposes handler props for save/preview/detect; the bridge swaps implementations when running inside VS Code.
