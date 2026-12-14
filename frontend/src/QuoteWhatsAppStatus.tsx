import { useEffect, useState } from 'react';
import { Alert } from '@mui/material';
import { api } from './api';
import type { QuoteWhatsAppStatus as Status } from './types';

const messages = {
  pending: { severity: 'info', text: 'WhatsApp: envío en cola.' },
  processing: { severity: 'info', text: 'WhatsApp: procesando el envío.' },
  accepted: { severity: 'success', text: 'WhatsApp aceptó el mensaje. La entrega al destinatario aún no está confirmada.' },
  failed: { severity: 'warning', text: 'La cotización se guardó, pero WhatsApp no aceptó el envío. Revisa la configuración del canal.' },
  unconfirmed: { severity: 'warning', text: 'La cotización se guardó, pero no se pudo confirmar el envío a WhatsApp.' },
  skipped: { severity: 'warning', text: 'La cotización se guardó sin enviar WhatsApp. Revisa el número y la configuración del canal.' },
} as const satisfies Record<Status, { severity: 'info' | 'success' | 'warning'; text: string }>;

const inProgress = (status: Status | null | undefined) => status === 'pending' || status === 'processing';

export function QuoteWhatsAppStatus({ quoteId, initialStatus }: { quoteId: string; initialStatus?: Status | null }) {
  const [status, setStatus] = useState(initialStatus);
  const [checkStopped, setCheckStopped] = useState(false);

  useEffect(() => {
    if (initialStatus && !inProgress(initialStatus)) return;
    const request = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let lastStatus: Status | null | undefined = initialStatus;
    let tries = 0;
    const check = async () => {
      tries++;
      try {
        const { data } = await api.get<{ status: Status | null }>(`/api/quotes/${encodeURIComponent(quoteId)}/whatsapp`, {
          signal: request.signal,
          timeout: 8000,
        });
        if (request.signal.aborted) return;
        if (data.status != null || !inProgress(lastStatus)) {
          lastStatus = data.status;
          setStatus(lastStatus);
        }
      } catch {
        if (request.signal.aborted) return;
        // A missing status (including an older API) must not affect the PDF.
      }
      if (!inProgress(lastStatus)) return;
      if (tries < 24) timeout = setTimeout(() => void check(), 2500);
      else setCheckStopped(true);
    };
    void check();
    return () => {
      request.abort();
      clearTimeout(timeout);
    };
  }, [quoteId, initialStatus]);

  const message = status && Object.prototype.hasOwnProperty.call(messages, status) ? messages[status] : null;
  if (!message) return null;
  return <Alert severity={message.severity}>
    {message.text}{checkStopped && ' Vuelve a abrir la cotización para consultar el estado.'}
  </Alert>;
}
