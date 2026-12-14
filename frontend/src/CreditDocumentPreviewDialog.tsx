import { useEffect, useId, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Typography, useMediaQuery, useTheme } from '@mui/material';
import { api } from './api';
import type { CreditDocument } from './types';

type Preview =
  | { status: 'loading' | 'unsupported' | 'pdf-viewer-disabled' | 'error' }
  | { status: 'ready'; url: string; isPdf: boolean };

async function previewMime(file: Blob) {
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const matches = (bytes: number[], offset = 0) => bytes.every((byte, i) => header[offset + i] === byte);

  // Archived uploads may have a generic or client-supplied Content-Type.
  // Only give the browser a renderable type for recognized PDF or raster bytes.
  if (matches([0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf';
  if (matches([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (matches([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (matches([0x52, 0x49, 0x46, 0x46]) && matches([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return undefined;
}

export function CreditDocumentPreviewDialog({ applicationId, attachment, onClose }: {
  applicationId: string;
  attachment: CreditDocument;
  onClose: () => void;
}) {
  const titleId = useId();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [preview, setPreview] = useState<Preview>({ status: 'loading' });
  const name = attachment.fileName || attachment.name;

  useEffect(() => {
    const request = new AbortController();
    let objectUrl: string | undefined;
    const load = async () => {
      try {
        const { data } = await api.get<Blob>(`/api/credit-applications/${applicationId}/documents/${attachment.id}/file`, {
          responseType: 'blob',
          signal: request.signal
        });
        const mime = await previewMime(data);
        if (request.signal.aborted) return;
        if (!mime) {
          setPreview({ status: 'unsupported' });
          return;
        }
        if (mime === 'application/pdf' && navigator.pdfViewerEnabled === false) {
          setPreview({ status: 'pdf-viewer-disabled' });
          return;
        }
        objectUrl = URL.createObjectURL(data.slice(0, data.size, mime));
        setPreview({ status: 'ready', url: objectUrl, isPdf: mime === 'application/pdf' });
      } catch {
        if (!request.signal.aborted) setPreview({ status: 'error' });
      }
    };
    void load();
    return () => {
      request.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [applicationId, attachment.id]);

  return <Dialog open onClose={onClose} fullWidth maxWidth="lg" fullScreen={fullScreen} aria-labelledby={titleId}>
    <DialogTitle id={titleId}>
      Vista previa del documento
      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{name}</Typography>
    </DialogTitle>
    <DialogContent dividers sx={{ p: { xs: 1, sm: 2 } }}>
      {preview.status === 'loading' && <>
        <LinearProgress aria-label="Cargando documento" />
        <Typography variant="body2" role="status" sx={{ mt: 1 }}>Cargando documento…</Typography>
      </>}
      {preview.status === 'unsupported' && <Alert severity="info">Este archivo no se puede mostrar en pantalla. Si lo necesitas, usa la opción «Descargar».</Alert>}
      {preview.status === 'pdf-viewer-disabled' && <Alert severity="info">Este navegador no tiene habilitada la vista de PDF. Puedes activar su visor o usar «Descargar».</Alert>}
      {preview.status === 'error' && <Alert severity="error">No se pudo mostrar el documento. Cierra esta ventana e intenta de nuevo.</Alert>}
      {preview.status === 'ready' && (preview.isPdf ?
        <Box component="iframe" title={`Vista previa de ${name}`} src={preview.url}
          sx={{ width: '100%', height: { xs: '72dvh', sm: '68dvh' }, display: 'block', border: 0 }} /> :
        <Box component="img" alt={`Vista previa de ${name}`} src={preview.url} onError={() => setPreview({ status: 'error' })}
          sx={{ display: 'block', mx: 'auto', maxWidth: '100%', maxHeight: { xs: '72dvh', sm: '68dvh' }, objectFit: 'contain' }} />)}
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose}>Cerrar</Button>
    </DialogActions>
  </Dialog>;
}
