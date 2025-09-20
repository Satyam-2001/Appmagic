import { alpha, createTheme } from "@mui/material/styles";

export type ThemeMode = "dark" | "light";

interface ThemeTokenSet {
  primary: string;
  primaryContrast: string;
  secondary: string;
  success: string;
  error: string;
  text: string;
  mutedText: string;
  base: string;
  surface: string;
  overlay: string;
  divider: string;
  inputBackground: string;
  focusBorder: string;
}

const FALLBACK_TOKENS: Record<ThemeMode, ThemeTokenSet> = {
  dark: {
    primary: "#0e639c",
    primaryContrast: "#ffffff",
    secondary: "#3794ff",
    success: "#89d185",
    error: "#f48771",
    text: "#f3f3f3",
    mutedText: "rgba(243,243,243,0.7)",
    base: "#1e1e1e",
    surface: "#252526",
    overlay: "rgba(37,37,37,0.85)",
    divider: "rgba(255,255,255,0.12)",
    inputBackground: "rgba(255,255,255,0.05)",
    focusBorder: "#007acc",
  },
  light: {
    primary: "#0078d4",
    primaryContrast: "#ffffff",
    secondary: "#005a9e",
    success: "#388e3c",
    error: "#d32f2f",
    text: "#1e1e1e",
    mutedText: "rgba(30,30,30,0.65)",
    base: "#ffffff",
    surface: "#f3f3f3",
    overlay: "rgba(255,255,255,0.92)",
    divider: "rgba(0,0,0,0.12)",
    inputBackground: "rgba(0,0,0,0.05)",
    focusBorder: "#005a9e",
  },
};

const getComputedStyleSafe = (): CSSStyleDeclaration | null => {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  const { body } = document;
  if (!body) {
    return null;
  }

  return window.getComputedStyle(body);
};

const readColorVariable = (
  style: CSSStyleDeclaration | null,
  variable: string,
  fallback: string,
): string => {
  const value = style?.getPropertyValue(variable)?.trim();
  return value || fallback;
};

const resolveTokens = (mode: ThemeMode): ThemeTokenSet => {
  const style = getComputedStyleSafe();
  const fallback = FALLBACK_TOKENS[mode];

  const tokens: ThemeTokenSet = {
    primary: readColorVariable(style, "--vscode-button-background", fallback.primary),
    primaryContrast: readColorVariable(style, "--vscode-button-foreground", fallback.primaryContrast),
    secondary: readColorVariable(style, "--vscode-textLink-foreground", fallback.secondary),
    success: readColorVariable(style, "--vscode-testing-iconPassed", fallback.success),
    error: readColorVariable(style, "--vscode-testing-iconErrored", fallback.error),
    text: readColorVariable(style, "--vscode-foreground", fallback.text),
    mutedText: readColorVariable(style, "--vscode-descriptionForeground", fallback.mutedText),
    base: readColorVariable(style, "--vscode-editor-background", fallback.base),
    surface: readColorVariable(style, "--vscode-editorWidget-background", fallback.surface),
    overlay: readColorVariable(style, "--vscode-editorGroupHeader-tabsBackground", fallback.overlay),
    divider: readColorVariable(style, "--vscode-editorGroup-border", fallback.divider),
    inputBackground: readColorVariable(style, "--vscode-input-background", fallback.inputBackground),
    focusBorder: readColorVariable(style, "--vscode-focusBorder", fallback.focusBorder),
  };

  if (!tokens.mutedText) {
    tokens.mutedText = alpha(tokens.text, 0.7);
  }

  if (!tokens.overlay) {
    tokens.overlay = mode === "light" ? alpha(tokens.surface, 0.95) : alpha(tokens.surface, 0.85);
  }

  if (!tokens.divider) {
    tokens.divider = alpha(tokens.text, 0.12);
  }

  if (!tokens.inputBackground) {
    tokens.inputBackground = mode === "light" ? alpha(tokens.surface, 0.65) : alpha(tokens.surface, 0.3);
  }

  return tokens;
};

const buildPalette = (mode: ThemeMode, tokens: ThemeTokenSet) => ({
  mode,
  primary: { main: tokens.primary, contrastText: tokens.primaryContrast },
  secondary: { main: tokens.secondary },
  background: { default: tokens.base, paper: tokens.surface },
  text: { primary: tokens.text, secondary: tokens.mutedText },
  divider: tokens.divider,
  success: { main: tokens.success },
  error: { main: tokens.error },
});

export const buildTheme = (mode: ThemeMode = "dark") => {
  const tokens = resolveTokens(mode);
  const palette = buildPalette(mode, tokens);
  const accentStart = alpha(tokens.primary, mode === "light" ? 0.12 : 0.2);
  const accentEnd = alpha(tokens.secondary, mode === "light" ? 0.1 : 0.18);
  const overlayBackground = tokens.overlay || (mode === "light" ? alpha(tokens.surface, 0.95) : alpha(tokens.surface, 0.88));

  return createTheme({
    palette,
    typography: {
      fontFamily: [
        "Inter",
        "Segoe UI",
        "system-ui",
        "-apple-system",
        "BlinkMacSystemFont",
        "'Helvetica Neue'",
        "sans-serif",
      ].join(","),
      fontWeightRegular: 400,
      fontWeightMedium: 500,
      fontWeightBold: 600,
      h1: {
        fontSize: "2.8rem",
        fontWeight: 600,
        letterSpacing: "-0.04em",
      },
      h2: {
        fontSize: "2.2rem",
        fontWeight: 600,
        letterSpacing: "-0.03em",
      },
      h3: {
        fontSize: "1.8rem",
        fontWeight: 600,
        letterSpacing: "-0.02em",
      },
      h4: {
        fontSize: "1.5rem",
        fontWeight: 600,
      },
      subtitle1: {
        fontSize: "1rem",
        fontWeight: 500,
        letterSpacing: "0.01em",
      },
      body1: {
        fontSize: "0.95rem",
        lineHeight: 1.56,
      },
      button: {
        fontWeight: 600,
        letterSpacing: "0.03em",
      },
    },
    shape: {
      borderRadius: 18,
    },
    shadows: [
      "none",
      "0px 8px 30px rgba(13,16,26,0.35)",
      "0px 16px 50px rgba(13,16,26,0.4)",
      ...Array(22).fill("0px 16px 40px rgba(8,10,20,0.28)"),
    ] as any,
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            // background: `radial-gradient(circle at top left, ${accentStart}, transparent 55%),
            // radial-gradient(circle at bottom right, ${accentEnd}, transparent 55%),
            // ${tokens.base}`,
            color: tokens.text,
            minHeight: "100vh",
          },
          "*:focus-visible": {
            outline: `2px solid ${alpha(tokens.focusBorder || tokens.primary, 0.6)}`,
            outlineOffset: "2px",
          },
        },
      },
      MuiPaper: {
        defaultProps: {
          elevation: 0,
          variant: "outlined",
        },
        styleOverrides: {
          root: {
            backgroundImage: "none",
            backgroundColor: overlayBackground,
            borderColor: alpha(tokens.focusBorder || tokens.primary, 0.2),
            backdropFilter: "blur(18px)",
          },
        },
      },
      MuiCard: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            borderRadius: 22,
            border: `1px solid ${alpha(tokens.primary, 0.18)}`,
            backgroundImage: `linear-gradient(135deg, ${alpha(tokens.primary, mode === "light" ? 0.08 : 0.12)}, ${alpha(tokens.secondary, mode === "light" ? 0.06 : 0.08)})`,
            backdropFilter: "blur(24px)",
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: "none",
            borderRadius: 14,
            paddingLeft: "1.2rem",
            paddingRight: "1.2rem",
          },
          containedPrimary: {
            backgroundImage: `linear-gradient(120deg, ${tokens.primary}, ${tokens.secondary})`,
            boxShadow: "0 12px 30px rgba(99,102,241,0.35)",
            "&:hover": {
              backgroundImage: `linear-gradient(120deg, ${alpha(tokens.primary, 0.85)}, ${alpha(tokens.secondary, 0.85)})`,
            },
          },
        },
      },
      MuiTabs: {
        styleOverrides: {
          indicator: {
            background: `linear-gradient(120deg, ${tokens.primary}, ${tokens.secondary})`,
            height: 3,
            borderRadius: 2,
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: "none",
            fontWeight: 500,
            fontSize: "0.95rem",
            "&.Mui-selected": {
              color: tokens.text,
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 999,
            fontWeight: 500,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
          },
        },
      },
      MuiTextField: {
        defaultProps: {
          variant: "filled",
        },
        styleOverrides: {
          root: {
            backgroundColor: tokens.inputBackground,
            borderRadius: 14,
          },
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          root: {
            color: alpha(tokens.text, 0.65),
            fontWeight: 500,
            letterSpacing: "0.02em",
            "&.Mui-focused": {
              color: tokens.text,
            },
            "&.MuiInputLabel-filled": {
              transform: "translate(18px, 20px) scale(1)",
            },
            "&.MuiInputLabel-filled.MuiInputLabel-shrink": {
              transform: "translate(12px, 8px) scale(0.78)",
            },
          },
        },
      },
      MuiFilledInput: {
        styleOverrides: {
          root: {
            backgroundColor: alpha(tokens.inputBackground, mode === "light" ? 0.95 : 0.8),
            borderRadius: 14,
            "&:before, &:after": {
              display: "none",
            },
            "&.Mui-focused": {
              backgroundColor: alpha(tokens.inputBackground, mode === "light" ? 1 : 0.95),
              boxShadow: `0 0 0 1px ${alpha(tokens.focusBorder || tokens.primary, 0.35)}`,
            },
          },
          input: {
            padding: "24px 18px 12px",
            color: tokens.text,
          },
        },
      },
      MuiCheckbox: {
        styleOverrides: {
          root: {
            color: alpha(tokens.text, 0.6),
          },
        },
      },
      MuiSwitch: {
        styleOverrides: {
          switchBase: {
            color: alpha(tokens.text, 0.6),
          },
          track: {
            backgroundColor: alpha(tokens.primary, 0.4),
          },
        },
      },
      MuiDivider: {
        styleOverrides: {
          root: {
            borderColor: tokens.divider,
          },
        },
      },
    },
  });
};

export const theme = buildTheme();
