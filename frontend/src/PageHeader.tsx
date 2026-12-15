import { alpha, Box, Button, Stack, Typography } from '@mui/material';
import Add from '@mui/icons-material/Add';
import Refresh from '@mui/icons-material/Refresh';
import { uiAccent, uiHeroGradient, uiHeroText, uiNavyDeep } from './designTokens';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: string;
  onAction?: () => void;
  onRefresh?: () => void;
  secondaryAction?: { label: string; onClick: () => void };
}

const quietAction = {
  color: '#fff', borderColor: 'rgba(255,255,255,.45)', bgcolor: 'transparent',
  '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,.13)' }
};

export function PageHeader({ title, subtitle, action, onAction, onRefresh, secondaryAction }: PageHeaderProps) {
  return <Box component="header" sx={{ position: 'relative', isolation: 'isolate', overflow: 'hidden',
    px: { xs: 2, sm: 2.75 }, py: { xs: 1.8, sm: 2.35 }, borderRadius: 2, color: '#fff', background: uiHeroGradient,
    boxShadow: `0 8px 22px ${alpha(uiNavyDeep, .14)}`,
    '&::after': { content: '""', pointerEvents: 'none', position: 'absolute', zIndex: -1, right: { xs: 27, sm: '27%' },
      top: 15, width: 18, height: 18, borderRadius: '5px', backgroundColor: alpha(uiHeroText, .20),
      boxShadow: `-24px 0 ${alpha(uiHeroText, .14)}, -24px 24px ${alpha(uiHeroText, .10)}, 0 24px ${alpha(uiHeroText, .12)}, 24px -4px ${alpha(uiAccent, .30)}` }
  }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} justifyContent="space-between" gap={1.5}>
      <Box sx={{ pl: 1.5, borderLeft: `3px solid ${uiAccent}`, minWidth: 0 }}>
        <Typography component="h1" variant="h4" fontWeight={850} sx={{ fontSize: { xs: 24, sm: 28, md: 32 }, lineHeight: 1.16, color: '#fff', overflowWrap: 'anywhere' }}>{title}</Typography>
        {subtitle && <Typography color={uiHeroText} fontSize={{ xs: 13, sm: 14 }} sx={{ mt: .45 }}>{subtitle}</Typography>}
      </Box>
      {(action || onRefresh || secondaryAction) && <Stack direction="row" useFlexGap flexWrap="wrap" gap={.85} sx={{
        justifyContent: { xs: 'flex-start', sm: 'flex-end' },
        '& .MuiButton-root': { flexGrow: { xs: 1, sm: 0 } },
        '& .Mui-focusVisible': { outlineColor: uiAccent }
      }}>
        {onRefresh && <Button variant="outlined" startIcon={<Refresh />} onClick={onRefresh} sx={quietAction}>Actualizar</Button>}
        {secondaryAction && <Button variant="outlined" onClick={secondaryAction.onClick} sx={quietAction}>{secondaryAction.label}</Button>}
        {action && <Button variant="contained" startIcon={<Add />} onClick={onAction}>{action}</Button>}
      </Stack>}
    </Stack>
  </Box>;
}
