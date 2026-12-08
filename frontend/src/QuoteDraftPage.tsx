import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Paper, Stack, Typography } from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Save from '@mui/icons-material/Save';
import { useBlocker, useNavigate } from 'react-router-dom';
import { PageHeader } from './PageHeader';
import { QuoteSectionNav, quoteSections, type DraftSection } from './QuoteSectionNav';
import { uiBorder, uiSurface } from './designTokens';

type DraftControls<T> = { saving: boolean; dirty: boolean; reset: (value: T) => void };

export type DraftPageConfig = {
  title: string;
  subtitle: string;
  sectionLabel: string;
  sections: readonly DraftSection[];
  fieldsetLabel: string;
  saveLabel: string;
  backLabel: string;
  backTo: string;
  unsavedLabel: string;
  discardTitle: string;
  discardDescription: string;
};

const quoteDraftConfig: DraftPageConfig = {
  title: 'Nueva cotización',
  subtitle: 'Completa los datos del cliente, agrega los artículos y revisa las condiciones antes de guardar.',
  sectionLabel: 'Secciones de la cotización',
  sections: quoteSections,
  fieldsetLabel: 'Datos de la cotización',
  saveLabel: 'Guardar cotización',
  backLabel: 'Volver a cotizaciones',
  backTo: '/cotizaciones',
  unsavedLabel: 'La cotización no se ha guardado',
  discardTitle: '¿Salir sin guardar la cotización?',
  discardDescription: 'Si sales ahora, perderás los datos ingresados en esta cotización.'
};

export function QuoteDraftPage<T, TResult>({ initial, onSave, onSaved, getError, children, config = quoteDraftConfig }: {
  initial: T;
  onSave: (value: T) => Promise<TResult>;
  onSaved: (result: TResult) => void;
  getError: (error: unknown) => string;
  children: (value: T, update: (patch: Partial<T>) => void, controls: DraftControls<T>) => ReactNode;
  config?: DraftPageConfig;
}) {
  const [value, setValue] = useState(initial);
  const [savedBaseline, setSavedBaseline] = useState(() => JSON.stringify(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const saveInFlight = useRef(false);
  const committed = useRef(false);
  const navigate = useNavigate();
  const dirty = JSON.stringify(value) !== savedBaseline;
  const blocker = useBlocker(useCallback(() => !committed.current && (dirty || saveInFlight.current), [dirty]));

  useEffect(() => {
    if (blocker.state === 'blocked' && saveInFlight.current) blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!dirty && !saving) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (committed.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [dirty, saving]);

  const save = async () => {
    if (saveInFlight.current || committed.current) return;
    saveInFlight.current = true;
    setSaving(true);
    setError('');
    let result: TResult;
    try {
      result = await onSave(value);
    } catch (reason) {
      setError(getError(reason));
      return;
    } finally {
      setSaving(false);
      saveInFlight.current = false;
    }
    committed.current = true;
    onSaved(result);
  };

  const leave = () => navigate(config.backTo, { replace: true });

  return <Stack spacing={2} sx={{ pb: { xs: 13, sm: 12 } }}>
    <Box><Button startIcon={<ArrowBack />} onClick={leave} disabled={saving}>{config.backLabel}</Button></Box>
    <PageHeader title={config.title} subtitle={config.subtitle} />
    <QuoteSectionNav sections={config.sections} label={config.sectionLabel} />
    <Box component="fieldset" disabled={saving} sx={{ m: 0, p: 0, border: 0, minWidth: 0 }} aria-label={config.fieldsetLabel}>
      {children(value, (patch) => { if (!saveInFlight.current) setValue((current) => ({ ...current, ...patch })); }, {
        saving,
        dirty,
        reset: (next) => {
          if (saveInFlight.current) return;
          setValue(next);
          setSavedBaseline(JSON.stringify(next));
          setError('');
        }
      })}
    </Box>
    <Paper square elevation={0} component="footer" sx={{ position: 'fixed', bottom: 0, left: { xs: 0, md: 'var(--crm-drawer-width, 272px)' }, right: 0,
      zIndex: (theme) => theme.zIndex.appBar - 1, bgcolor: uiSurface, borderTop: `1px solid ${uiBorder}` }}>
      <Stack spacing={.75} sx={{ maxWidth: 1760, mx: 'auto', px: { xs: 1.5, sm: 3 }, pt: 1, pb: 'max(8px, env(safe-area-inset-bottom))' }}>
        {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={.75}>
          <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
            {dirty ? 'Cambios sin guardar' : config.unsavedLabel}
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={.75} sx={{ ml: 'auto', width: { xs: '100%', sm: 'auto' }, '& button': { flexGrow: { xs: 1, sm: 0 } } }}>
            <Button variant="outlined" onClick={leave} disabled={saving}>Cancelar</Button>
            <Button variant="contained" startIcon={<Save />} onClick={() => void save()} disabled={saving}>
              {saving ? 'Guardando…' : config.saveLabel}
            </Button>
          </Stack>
        </Stack>
      </Stack>
    </Paper>
    <Dialog open={blocker.state === 'blocked' && !saving} onClose={() => blocker.reset?.()} aria-labelledby="discard-draft-title">
      <DialogTitle id="discard-draft-title">{config.discardTitle}</DialogTitle>
      <DialogContent sx={{ pt: '16px !important' }}><DialogContentText>{config.discardDescription}</DialogContentText></DialogContent>
      <DialogActions>
        <Button autoFocus onClick={() => blocker.reset?.()}>Seguir editando</Button>
        <Button color="error" variant="contained" onClick={() => blocker.proceed?.()}>Salir sin guardar</Button>
      </DialogActions>
    </Dialog>
  </Stack>;
}
