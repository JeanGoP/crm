import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Stack, Typography } from '@mui/material';
import SyncAlt from '@mui/icons-material/SyncAlt';
import { Link } from 'react-router-dom';
import type { AxiosError } from 'axios';
import { api } from './api';
import { useAuthStore } from './store';

interface SyncIssue {
  erpCode: string;
  description: string;
  reason: string;
}

interface SyncPreview {
  companyId: string;
  total: number;
  linked: number;
  toLink: number;
  toCreate: number;
  conflicts: number;
  issues: SyncIssue[];
}

interface SyncResult {
  scanned: number;
  linked: number;
  created: number;
  alreadyLinked: number;
  conflicts: number;
  issues: SyncIssue[];
}

type SyncState =
  | { mode: 'loading' }
  | { mode: 'unlinked' }
  | { mode: 'preview'; data: SyncPreview }
  | { mode: 'applying' }
  | { mode: 'result'; data: SyncResult }
  | { mode: 'error'; message: string };

const count = new Intl.NumberFormat('es-CO');
const path = '/api/products/erp-sync';

function syncError(error: unknown, applying = false) {
  const response = error as AxiosError<{ detail?: string }>;
  if (response.response?.status === 403) return 'Solo un administrador puede sincronizar artículos.';
  if (response.response?.data?.detail) return response.response.data.detail;
  if (applying) return 'No se pudo confirmar el resultado. Consulta la vista previa de nuevo antes de reintentar.';
  return 'No se pudo consultar la conexión con el ERP. Intenta de nuevo.';
}

function selectedCompany() {
  const { user, activeCompanyId } = useAuthStore.getState();
  return user?.email?.toLowerCase() === 'admin@demo.com' ? activeCompanyId ?? user.companyId : user?.companyId;
}

export function ErpProductSync({ onSynced, companyId, canConfigureErp }: {
  onSynced: () => Promise<void>;
  companyId?: string;
  canConfigureErp: boolean;
}) {
  const dialogTitle = useId();
  const [state, setState] = useState<SyncState>();
  const previewRequest = useRef<AbortController>();
  const applying = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      previewRequest.current?.abort();
    };
  }, []);

  const close = () => {
    if (applying.current) return;
    previewRequest.current?.abort();
    setState(undefined);
  };

  const preview = useCallback(async () => {
    if (!companyId || applying.current || selectedCompany() !== companyId) return;
    previewRequest.current?.abort();
    const controller = new AbortController();
    previewRequest.current = controller;
    setState({ mode: 'loading' });
    try {
      const { data: status } = await api.get<{ enabled: boolean }>('/api/quotes/erp-catalog/status', { signal: controller.signal, timeout: 15000 });
      if (controller.signal.aborted || selectedCompany() !== companyId) return;
      if (status.enabled === false) { setState({ mode: 'unlinked' }); return; }
      const { data } = await api.get<SyncPreview>(`${path}/preview`, { signal: controller.signal, timeout: 120000 });
      if (controller.signal.aborted || selectedCompany() !== companyId) return;
      if (!companyId || data.companyId?.toLowerCase() !== companyId.toLowerCase()) {
        setState({ mode: 'error', message: 'La empresa activa no coincide con la vista previa. Verifica la empresa y vuelve a consultar.' });
        return;
      }
      setState({ mode: 'preview', data });
    } catch (error) {
      if (!controller.signal.aborted && selectedCompany() === companyId) setState({ mode: 'error', message: syncError(error) });
    }
  }, [companyId]);

  const apply = async () => {
    if (applying.current || state?.mode !== 'preview' || state.data.toLink + state.data.toCreate <= 0
      || selectedCompany() !== companyId || !useAuthStore.getState().user?.roles.includes('Administrador')) return;
    applying.current = true;
    setState({ mode: 'applying' });
    try {
      const { data } = await api.post<SyncResult>(path, { companyId: state.data.companyId }, { timeout: 180000 });
      if (!mounted.current || selectedCompany() !== companyId) return;
      setState({ mode: 'result', data });
      await onSynced();
    } catch (error) {
      if (mounted.current && selectedCompany() === companyId) setState({ mode: 'error', message: syncError(error, true) });
    } finally {
      applying.current = false;
    }
  };

  const isApplying = state?.mode === 'applying';
  const summary = state?.mode === 'preview' ? { total: state.data.total, alreadyLinked: state.data.linked,
    linked: state.data.toLink, created: state.data.toCreate, conflicts: state.data.conflicts, issues: state.data.issues } :
    state?.mode === 'result' ? { ...state.data, total: state.data.scanned } : undefined;

  return <>
    <Card><CardContent>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', md: 'center' }} gap={1.5}>
        <Box>
          <Typography fontWeight={900}>Catálogo del ERP</Typography>
          <Typography color="text.secondary" variant="body2">Trae los artículos de la empresa vinculada para cotizar. Se conservan las fichas, fotos y datos que ya están en el CRM.</Typography>
          <Typography color="text.secondary" variant="body2">Al cotizar se consulta en el ERP el precio sugerido y la existencia por bodega. El precio se puede ajustar en cada cotización.</Typography>
        </Box>
        <Button variant="contained" startIcon={<SyncAlt />} sx={{ flexShrink: 0 }} disabled={!companyId} onClick={() => void preview()}>
          Sincronizar artículos del ERP
        </Button>
      </Stack>
    </CardContent></Card>

    <Dialog open={Boolean(state)} onClose={close} disableEscapeKeyDown={isApplying} maxWidth="sm" fullWidth aria-labelledby={dialogTitle}>
      <DialogTitle id={dialogTitle}>{state?.mode === 'result' ? 'Resultado de la sincronización' : 'Sincronizar artículos del ERP'}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {state?.mode === 'loading' && <><Typography>Consultando el catálogo y comparando las fichas. Aún no se ha cambiado nada.</Typography>
            <LinearProgress aria-label="Consultando artículos del ERP" /></>}
          {state?.mode === 'unlinked' && <Alert severity="info">
            La empresa activa aún no está vinculada al ERP. {canConfigureErp
              ? 'Selecciona su empresa en el ERP en Configuración para poder sincronizar.'
              : 'Pide al administrador global que vincule esta empresa en Configuración.'} Tus fichas actuales no cambian.
          </Alert>}
          {isApplying && <><Typography>Sincronizando los artículos de esta empresa. Espera a que termine para revisar el resultado.</Typography>
            <LinearProgress aria-label="Sincronizando artículos del ERP" /></>}
          {state?.mode === 'error' && <Alert severity="error">{state.message}</Alert>}
          {summary && <>
            {state?.mode === 'preview' && <Typography>
              Las fichas que coincidan se vincularán conservando sus fotos y datos. Las fichas existentes que no coincidan no se borrarán ni se modificarán.
            </Typography>}
            {state?.mode === 'result' && <Alert severity={summary.conflicts > 0 ? 'warning' : 'success'}>Se completó la sincronización. No se borró ninguna ficha.</Alert>}
            <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: .75, m: 0 }}>
              {([
                ['Artículos revisados', summary.total],
                ['Ya vinculados', summary.alreadyLinked],
                [state?.mode === 'preview' ? 'Fichas existentes por vincular' : 'Fichas existentes vinculadas', summary.linked],
                [state?.mode === 'preview' ? 'Fichas nuevas por crear' : 'Fichas nuevas creadas', summary.created],
                ['Casos pendientes de revisar', summary.conflicts],
              ] as const).map(([label, total]) => <Box key={label} sx={{ display: 'contents' }}>
                <Typography component="dt" variant="body2">{label}</Typography>
                <Typography component="dd" variant="body2" fontWeight={800} sx={{ m: 0, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{count.format(total)}</Typography>
              </Box>)}
            </Box>
            {summary.conflicts > 0 && <Alert severity="warning">Los casos pendientes quedan sin cambios para evitar vincular la ficha equivocada.</Alert>}
            {summary.issues.length > 0 && <Stack component="ul" aria-label="Casos por revisar" divider={<Box sx={{ borderBottom: 1, borderColor: 'divider' }} />}
              spacing={.8} sx={{ listStyle: 'none', pl: 0, m: 0, overflowY: 'auto', maxHeight: 230 }}>
              {summary.issues.map((issue, index) => <Box component="li" key={`${issue.erpCode}-${index}`}>
                <Typography fontWeight={800} variant="body2" sx={{ overflowWrap: 'anywhere' }}>{issue.erpCode}{issue.description && ` · ${issue.description}`}</Typography>
                <Typography color="text.secondary" variant="body2" sx={{ overflowWrap: 'anywhere' }}>{issue.reason}</Typography>
              </Box>)}
            </Stack>}
            {summary.conflicts > summary.issues.length && summary.issues.length > 0 && <Typography variant="caption" color="text.secondary">
              Se muestran {count.format(summary.issues.length)} de {count.format(summary.conflicts)} casos pendientes.
            </Typography>}
            {state?.mode === 'preview' && summary.linked + summary.created === 0 && <Typography color="text.secondary" variant="body2">No hay cambios seguros por aplicar.</Typography>}
          </>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap' }}>
        <Button onClick={close} disabled={isApplying}>{state?.mode === 'result' || state?.mode === 'unlinked' ? 'Cerrar' : 'Cancelar'}</Button>
        {state?.mode === 'unlinked' && canConfigureErp && <Button component={Link} to="/configuracion?seccion=erp" variant="contained">Configurar conexión con el ERP</Button>}
        {state?.mode === 'error' && <Button variant="outlined" onClick={() => void preview()}>Consultar vista previa</Button>}
        {state?.mode === 'preview' && <Button variant="contained" disabled={state.data.toLink + state.data.toCreate <= 0}
          onClick={() => void apply()}>Aplicar sincronización</Button>}
      </DialogActions>
    </Dialog>
  </>;
}
