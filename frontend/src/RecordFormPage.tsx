import { useEffect, type ReactNode } from 'react';
import { Paper, Stack, Typography } from '@mui/material';
import { isAxiosError } from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import { QuoteDraftPage, type DraftPageConfig } from './QuoteDraftPage';
import type { DraftSection } from './QuoteSectionNav';
import { uiSoft } from './designTokens';

export type FormMode<T> = { open: boolean; item?: T; key?: string; requestedId?: string };

type FormSeed<T> = { name: string; path: string; id?: string; item: T };
type SeedState<T> = Record<string, unknown> & { recordFormSeed?: FormSeed<T> };

const getRecordId = (item: unknown): string | undefined => {
  if (item === null || typeof item !== 'object' || !('id' in item)) return undefined;
  return typeof item.id === 'string' && item.id.trim() ? item.id : undefined;
};

export function useRecordForm<T>(name: string, rows?: readonly T[]): [FormMode<T>, (next: FormMode<T>) => void] {
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const open = params.get('form') === name;
  const requestedId = open ? params.get('registro') || undefined : undefined;
  const state = location.state && typeof location.state === 'object' ? location.state as SeedState<T> : null;
  const seed = state?.recordFormSeed;
  const matchingSeed = open && seed?.name === name && seed?.path === location.pathname && seed?.id === requestedId
    ? seed.item : undefined;
  const item = requestedId ? rows?.find((row) => getRecordId(row) === requestedId) ?? matchingSeed : matchingSeed;

  const setForm = (next: FormMode<T>) => {
    if (!next.open && !open) return;
    const nextParams = new URLSearchParams(location.search);
    const nextState = { ...state };
    if (next.open) {
      const id = getRecordId(next.item) ?? next.requestedId;
      nextParams.set('form', name);
      if (id) nextParams.set('registro', id);
      else nextParams.delete('registro');
      // The list already supplies a canonical record; preserve state only for seeds/dependent lists.
      if (next.item !== undefined && !(id && rows?.some((row) => getRecordId(row) === id))) {
        nextState.recordFormSeed = { name, path: location.pathname, id, item: next.item };
      } else delete nextState.recordFormSeed;
    } else {
      nextParams.delete('form');
      nextParams.delete('registro');
      if (nextState.recordFormSeed?.name === name) delete nextState.recordFormSeed;
    }
    navigate({ pathname: location.pathname, search: nextParams.toString(), hash: location.hash },
      { replace: !next.open, state: Object.keys(nextState).length ? nextState : null });
  };

  return [open ? { open, item, requestedId, key: JSON.stringify([name, requestedId]) } : { open }, setForm];
}

type Controls<T> = { saving: boolean; dirty: boolean; reset: (value: T) => void };
type RecordFormProps<T> = {
  title: string;
  initial: T;
  onClose: () => void;
  onSave: (payload: T) => Promise<void>;
  children: (value: T, set: (patch: Partial<T>) => void, controls: Controls<T>) => ReactNode;
  sections?: readonly DraftSection[];
  backLabel?: string;
  saveLabel?: string;
  maxWidth?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
};

const emptySections: readonly DraftSection[] = [];

function formError(reason: unknown) {
  if (isAxiosError<{ detail?: string; title?: string }>(reason)) {
    if (reason.response?.status === 403) return 'No tienes permisos para realizar esta acción.';
    return reason.response?.data?.detail || reason.response?.data?.title || reason.message;
  }
  return reason instanceof Error && reason.message ? reason.message : 'No se pudieron guardar los cambios.';
}

export function RecordFormPage<T>({ open, ...props }: RecordFormProps<T> & { open: boolean }) {
  const location = useLocation();
  if (!open) return null;
  const params = new URLSearchParams(location.search);
  const editorKey = JSON.stringify([location.pathname, params.get('form'), params.get('registro')]);
  params.delete('form');
  params.delete('registro');
  const search = params.toString();
  const backTo = `${location.pathname}${search ? `?${search}` : ''}${location.hash}`;
  return <RecordDraftEditor key={editorKey} {...props} backTo={backTo} />;
}

function RecordDraftEditor<T>({ title, initial, onClose, onSave, children, sections = emptySections, backLabel = 'Volver',
  saveLabel = 'Guardar', backTo }: RecordFormProps<T> & { backTo: string }) {
  useEffect(() => { window.scrollTo(0, 0); }, []);

  const config: DraftPageConfig = {
    title,
    subtitle: 'Completa la información y guarda los cambios.',
    sectionLabel: 'Secciones del formulario',
    sections,
    fieldsetLabel: 'Datos del registro',
    saveLabel,
    backLabel,
    backTo,
    unsavedLabel: 'Sin cambios pendientes',
    discardTitle: '¿Salir sin guardar?',
    discardDescription: 'Si sales ahora, perderás los cambios que no hayas guardado.'
  };

  return <QuoteDraftPage initial={initial} config={config} onSave={onSave} onSaved={onClose} getError={formError}>
    {(value, set, controls) => <Stack spacing={2}>{children(value, set, controls)}</Stack>}
  </QuoteDraftPage>;
}

export function RecordFormSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <Paper component="section" aria-labelledby={id} variant="outlined" sx={{ p: { xs: 1.75, sm: 2.5 }, bgcolor: uiSoft }}>
    <Stack spacing={1.75}>
      <Typography component="h2" variant="subtitle1" fontWeight={800} id={id} tabIndex={-1} className="quoteSectionHeading">{title}</Typography>
      {children}
    </Stack>
  </Paper>;
}
