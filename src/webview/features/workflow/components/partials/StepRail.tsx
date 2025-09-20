import { alpha, styled } from "@mui/material/styles";
import { Box, Stack, Typography, ButtonBase } from "@mui/material";
import type { ReactElement, ReactNode } from "react";

export interface StepDescriptor {
  id: string;
  label: string;
  description: string;
  icon: ReactElement;
}

interface StepRailProps {
  steps: StepDescriptor[];
  activeStep: number;
  onStepChange: (index: number) => void;
  renderAfterStep?: (index: number) => ReactNode;
  disableSticky?: boolean;
}

const StepButton = styled(ButtonBase)(({ theme }) => ({
  borderRadius: 16,
  padding: theme.spacing(2.5),
  width: "100%",
  justifyContent: "flex-start",
  textAlign: "left",
  alignItems: "center",
  border: `1px solid ${alpha(theme.palette.primary.main, 0.18)}`,
  backgroundColor: alpha(theme.palette.common.white, 0.02),
  transition: theme.transitions.create(["background-color", "transform", "border-color"]),
  '&:hover': {
    backgroundColor: alpha(theme.palette.primary.main, 0.08),
    transform: "translateX(4px)",
  },
  '&.active': {
    borderColor: alpha(theme.palette.primary.main, 0.6),
    backgroundImage: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.28)}, ${alpha(theme.palette.secondary.main, 0.22)})`,
    boxShadow: "0 18px 40px rgba(99,102,241,0.25)",
    transform: "translateX(6px)",
  },
}));

export const StepRail: React.FC<StepRailProps> = ({
  steps,
  activeStep,
  onStepChange,
  renderAfterStep,
  disableSticky,
}) => (
  <Stack spacing={2.2} sx={{ position: disableSticky ? "static" : "sticky", top: disableSticky ? undefined : 24 }}>
    {steps.map((step, index) => (
      <Stack key={step.id} spacing={renderAfterStep ? 1.5 : 0}>
        <StepButton
          className={index === activeStep ? "active" : undefined}
          onClick={() => onStepChange(index)}
          focusRipple
        >
          <Stack direction="row" spacing={2} alignItems="center">
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: 14,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: index === activeStep ? alpha("#ffffff", 0.16) : alpha("#ffffff", 0.06),
              }}
            >
              {step.icon}
            </Box>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                {step.label}
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {step.description}
              </Typography>
            </Box>
          </Stack>
        </StepButton>
        {renderAfterStep ? renderAfterStep(index) : null}
      </Stack>
    ))}
  </Stack>
);

