import { PropsWithChildren, useMemo } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CssBaseline, StyledEngineProvider, ThemeProvider } from "@mui/material";
import { buildTheme, ThemeMode } from "@webview/app/theme";

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false,
      },
    },
  });

interface AppProvidersProps {
  mode: ThemeMode;
  themeKey: string;
}

export const AppProviders: React.FC<PropsWithChildren<AppProvidersProps>> = ({
  mode,
  themeKey,
  children,
}) => {
  const queryClient = useMemo(() => createQueryClient(), []);
  // themeKey forces a rebuild when VS Code switches themes without changing light/dark mode.
  const theme = useMemo(() => buildTheme(mode), [mode, themeKey]);

  return (
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </ThemeProvider>
    </StyledEngineProvider>
  );
};
