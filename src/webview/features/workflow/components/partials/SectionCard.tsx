import { Box, Chip, Paper, Stack, Typography } from "@mui/material";

interface SectionCardProps {
  title: string;
  eyebrow?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  eyebrow,
  description,
  action,
  children,
}) => (
  <Paper sx={{ p: 3.5, borderRadius: 3 }}>
    <Stack spacing={3.5}>
      <Stack direction="row" alignItems={{ xs: "flex-start", sm: "center" }} spacing={2}>
        <Box sx={{ flex: 1 }}>
          <Stack spacing={1}>
            {eyebrow && (
              <Chip
                label={eyebrow}
                size="small"
                color="primary"
                variant="outlined"
                sx={{
                  alignSelf: "flex-start",
                  fontSize: "0.65rem",
                  letterSpacing: "0.12em",
                }}
              />
            )}
            <Typography variant="h5" component="h2">
              {title}
            </Typography>
            {description && (
              <Typography variant="body2" sx={{ color: "text.secondary", maxWidth: 520 }}>
                {description}
              </Typography>
            )}
          </Stack>
        </Box>
        {action && <Box>{action}</Box>}
      </Stack>
      <Box>{children}</Box>
    </Stack>
  </Paper>
);
