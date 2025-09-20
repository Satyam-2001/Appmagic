import { Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import CheckIcon from "@mui/icons-material/CheckCircleRounded";
import RocketIcon from "@mui/icons-material/RocketLaunchRounded";
import type { WorkflowTemplate } from "@webview/features/workflow/schema";

interface TemplateCardProps {
  template: WorkflowTemplate;
  selected: boolean;
  onSelect: (template: WorkflowTemplate) => void;
}

const formatPlatforms = (platforms: string[]) =>
  platforms
    .map((platform) =>
      platform === "ios"
        ? "iOS"
        : platform === "ci"
        ? "CI"
        : platform.charAt(0).toUpperCase() + platform.slice(1)
    )
    .join(" · ");

export const TemplateCard: React.FC<TemplateCardProps> = ({ template, selected, onSelect }) => (
  <Card
    variant={selected ? "outlined" : undefined}
    sx={{
      width: "100%",
      height: "100%",
      display: "flex",
      borderWidth: selected ? 2 : 1,
      borderColor: selected ? "primary.main" : "divider",
      transition: (theme) => theme.transitions.create(["transform", "border"]),
      transform: selected ? "translateY(-6px)" : "none",
    }}
  >
    <CardActionArea
      onClick={() => onSelect(template)}
      sx={{ p: 3, height: "100%", display: "flex", alignItems: "stretch" }}
    >
      <Stack spacing={2.2} alignItems="flex-start" sx={{ width: "100%", height: "100%" }}>
        <Stack direction="row" spacing={1} alignItems="center">
          {selected ? <CheckIcon color="primary" /> : <RocketIcon color="secondary" />}
          <Typography variant="overline" sx={{ letterSpacing: "0.2em" }}>
            {selected ? "Selected" : "Template"}
          </Typography>
        </Stack>
        <Stack spacing={1} alignItems="flex-start" sx={{ flexGrow: 1 }}>
          <Typography variant="h6" component="h3">
            {template.name}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {template.description}
          </Typography>
        </Stack>
        <Chip
          label={formatPlatforms(template.platforms)}
          size="small"
          sx={{
            fontWeight: 500,
            letterSpacing: "0.06em",
            backgroundColor: "rgba(255,255,255,0.06)",
          }}
        />
      </Stack>
    </CardActionArea>
  </Card>
);



