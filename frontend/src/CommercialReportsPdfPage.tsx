import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Grid, LinearProgress, Stack, TextField, Typography } from '@mui/material';
import Download from '@mui/icons-material/Download';
import Print from '@mui/icons-material/Print';
import { api } from './api';
import { useAuthStore } from './store';
import type { CommercialReports, Company } from './types';
import type { CommercialReportKind } from './CommercialReportPdf';

const todayBogota = () => new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date());

const reports: { kind: CommercialReportKind; title: string; description: string }[] = [
  { kind: 'summary', title: 'Resumen comercial', description: 'Cotizaciones, conversión, créditos aprobados y valor.' },
  { kind: 'advisors', title: 'Efectividad por asesor', description: 'Actividad, devoluciones, aprobación y valor por asesor.' },
  { kind: 'quoteStatus', title: 'Cotizaciones por estado', description: 'Cotizaciones vigentes, vencidas y convertidas.' },
  { kind: 'creditStatus', title: 'Solicitudes por estado', description: 'Solicitudes y valores en cada etapa del crédito.' },
  { kind: 'products', title: 'Productos más cotizados', description: 'Artículos con mayor demanda y valor cotizado.' },
  { kind: 'trend', title: 'Tendencia diaria', description: 'Cotizaciones y solicitudes creadas por día; cuántas de ellas están aprobadas.' },
  { kind: 'branches', title: 'Resultados por sede', description: 'Actividad comercial y aprobaciones por sede.' }
];

function errorMessage(error: unknown) {
  const response = error as { response?: { data?: { detail?: string; title?: string } }; message?: string };
  return response.response?.data?.detail ?? response.response?.data?.title ?? response.message ?? 'No se pudo generar el reporte.';
}

export function CommercialReportsPdfPage() {
  const today = todayBogota();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [pdfUrl, setPdfUrl] = useState<string>();
  const [reportTitle, setReportTitle] = useState('');
  const [reportPeriod, setReportPeriod] = useState('');
  const [filename, setFilename] = useState('');
  const [loadingKind, setLoadingKind] = useState<CommercialReportKind>();
  const [error, setError] = useState('');
  const frame = useRef<HTMLIFrameElement>(null);
  const companyId = useAuthStore((state) => state.activeCompanyId ?? state.user?.companyId);

  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }, [pdfUrl]);
  useEffect(() => { setPdfUrl(undefined); }, [companyId]);

  const generate = async (kind: CommercialReportKind) => {
    if (!from || !to || from > to) {
      setError('Selecciona un periodo válido.');
      return;
    }
    setLoadingKind(kind);
    setError('');
    try {
      const { data } = await api.get<CommercialReports>('/api/commercial-reports', { params: { from, to } });
      if (!Array.isArray(data.dailyTrend) || !Array.isArray(data.branches))
        throw new Error('La API CRM aún no tiene la versión nueva de reportes. Actualiza el backend antes de generar el PDF.');
      const { createCommercialReportPdf } = await import('./CommercialReportPdf');
      let companyName = 'EnMarcha CRM';
      try {
        const { data: companies } = await api.get<Company[]>('/api/companies');
        companyName = companies.find((company) => company.id === companyId)?.name ?? companyName;
      } catch { /* El nombre no debe impedir generar el informe. */ }
      const blob = createCommercialReportPdf(kind, data, from, to, companyName);
      setPdfUrl(URL.createObjectURL(blob));
      setReportTitle(reports.find((report) => report.kind === kind)?.title ?? 'Reporte comercial');
      setReportPeriod(`${from} al ${to}`);
      setFilename(`reporte-${kind}-${from}-${to}.pdf`);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoadingKind(undefined);
    }
  };

  return <Stack spacing={2.5}>
    <Box sx={{ p: 2.5, color: 'white', borderRadius: 2, background: 'linear-gradient(110deg, #155e75, #0f766e, #334155)' }}>
      <Typography variant="h4" fontWeight={900}>Reportes comerciales</Typography>
      <Typography fontSize={13}>Cada informe se genera como PDF independiente, listo para consultar e imprimir.</Typography>
    </Box>
    <Card><CardContent><Stack spacing={1.5}>
      <Typography variant="h6" fontWeight={900}>Periodo del reporte</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
        <TextField type="date" label="Desde" value={from} onChange={(event) => { setFrom(event.target.value); setPdfUrl(undefined); }} InputLabelProps={{ shrink: true }} />
        <TextField type="date" label="Hasta" value={to} onChange={(event) => { setTo(event.target.value); setPdfUrl(undefined); }} InputLabelProps={{ shrink: true }} />
        <Typography color="text.secondary" fontSize={13}>Los datos se consultan solo cuando pulsas «Ver PDF».</Typography>
      </Stack>
    </Stack></CardContent></Card>
    {error && <Alert severity="error">{error}</Alert>}
    {loadingKind && <LinearProgress />}
    <Grid container spacing={2}>{reports.map((report) => <Grid item xs={12} sm={6} lg={4} key={report.kind}>
      <Card sx={{ height: '100%' }}><CardContent sx={{ height: '100%' }}><Stack spacing={1.5} sx={{ height: '100%' }}>
        <Typography variant="h6" fontWeight={900}>{report.title}</Typography>
        <Typography color="text.secondary" fontSize={13} sx={{ flexGrow: 1 }}>{report.description}</Typography>
        <Button variant="outlined" disabled={Boolean(loadingKind)} onClick={() => void generate(report.kind)}>
          {loadingKind === report.kind ? 'Generando PDF...' : 'Ver PDF'}
        </Button>
      </Stack></CardContent></Card>
    </Grid>)}</Grid>
    {pdfUrl && <Card><CardContent><Stack spacing={1.5}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1}>
        <Box><Typography variant="h6" fontWeight={900}>{reportTitle}</Typography>
          <Typography color="text.secondary" fontSize={13}>Vista previa PDF · {reportPeriod}</Typography></Box>
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button variant="outlined" startIcon={<Print />} onClick={() => frame.current?.contentWindow?.print()}>Imprimir</Button>
          <Button component="a" href={pdfUrl} target="_blank" rel="noopener noreferrer" variant="outlined">Abrir PDF</Button>
          <Button component="a" href={pdfUrl} download={filename} variant="contained" startIcon={<Download />}>Descargar PDF</Button>
        </Stack>
      </Stack>
      <Box component="iframe" ref={frame} src={pdfUrl} title={`PDF de ${reportTitle}`}
        sx={{ width: '100%', height: { xs: 520, md: 780 }, border: '1px solid #d9e2ec', borderRadius: 1 }} />
    </Stack></CardContent></Card>}
  </Stack>;
}
