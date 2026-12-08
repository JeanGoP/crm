import { Fragment, useMemo, useState } from 'react';
import { Box, Button, Chip, Collapse, IconButton, InputAdornment, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import Search from '@mui/icons-material/Search';
import Phone from '@mui/icons-material/Phone';
import Visibility from '@mui/icons-material/Visibility';
import AutoAwesome from '@mui/icons-material/AutoAwesome';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { uiBorder, uiMint, uiMintBorder, uiPage, uiPrimary, uiPrimaryDark, uiSoft, uiSurface } from './designTokens';
import type { Quote } from './types';
import { useNavigate } from 'react-router-dom';

const money = (amount: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount);
const date = (value: string) => {
  const parsed = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime()) ? '-' : parsed.toLocaleDateString('es-CO');
};
const customerName = (q: Quote) => [q.customerFirstName ? [q.customerFirstName, q.customerMiddleName].filter(Boolean).join(' ') : q.customerFirstNames,
  q.customerLastName ? [q.customerLastName, q.customerSecondLastName].filter(Boolean).join(' ') : q.customerLastNames].filter(Boolean).join(' ');
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const border = uiBorder;
const statusTone = (status: string) => {
  if (status === 'Aprobada' || status === 'Entregada') return { background: uiMint, color: uiPrimary };
  if (status === 'Rechazada' || status === 'Desistida') return { background: '#fdecec', color: '#b42318' };
  if (status === 'En estudio' || status === 'Documentos recibidos') return { background: '#e8f4f8', color: '#17647b' };
  if (status === 'Documentos pendientes') return { background: '#fff3e5', color: '#9a5700' };
  return { background: uiSoft, color: uiPrimaryDark };
};

function CellText({ value }: { value: string }) {
  return <Tooltip title={value}><Box component="span" sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value || '-'}</Box></Tooltip>;
}

type QuickFilter = 'all' | 'mine' | 'pending' | 'credit' | 'finished';

export function QuotesTable({ rows, onPreview, onAnalyze, onFollowUp, currentUserEmail, showTeam }: {
  rows: Quote[]; onPreview: (quote: Quote) => void; onAnalyze: (quote: Quote) => void;
  onFollowUp: (quote: Quote) => void; currentUserEmail?: string; showTeam: boolean;
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [expanded, setExpanded] = useState<string>();
  const filtered = useMemo(() => {
    const terms = normalize(search).trim().split(/\s+/).filter(Boolean);
    return rows.filter(q => {
      const finished = ['Entregada', 'Rechazada', 'Desistida'].includes(q.status || '');
      if (quickFilter === 'mine' && q.creatorEmail?.toLowerCase() !== currentUserEmail?.toLowerCase()) return false;
      if (quickFilter === 'pending' && (!q.nextAction || finished)) return false;
      if (quickFilter === 'credit' && !['Solicitud creada', 'Documentos pendientes', 'Documentos recibidos', 'En estudio', 'Aprobada'].includes(q.status || '')) return false;
      if (quickFilter === 'finished' && !finished) return false;
      const text = normalize([q.number, customerName(q), q.identificationNumber, q.salesPointName, q.status, q.advisorName,
        q.productName, q.salesPointRateName, q.promotionName, ...(q.items ?? []).map(i => i.productName)].join(' '));
      return terms.every(term => text.includes(term));
    });
  }, [rows, search, quickFilter, currentUserEmail]);
  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const headers = [
    ['Acciones', 145], ['Cliente', 245], ['Identificación', 135], ['Modalidad', 105], ['Estado', 155],
    ['Próxima acción', 235], ['Número', 175], ['Fecha', 105], ...(showTeam ? [['Asesor', 190] as const] : []), ['Sede', 175],
  ] as const;
  return <Paper variant="outlined" sx={{ overflow: 'hidden', borderColor: border, borderRadius: 1, boxShadow: 'none' }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1} sx={{ p: 1.25 }}>
      <TextField size="small" label="Buscar cotización" placeholder="Cliente, cédula, número, sede o producto" value={search}
        onChange={event => { setSearch(event.target.value); setPage(0); setExpanded(undefined); }}
        InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
        sx={{ width: { xs: '100%', sm: 420 } }} />
      <Typography variant="caption" color="text.secondary" sx={{ alignSelf: { sm: 'center' } }}>La flecha muestra productos, valores y plazos.</Typography>
    </Stack>
    <Stack direction="row" flexWrap="wrap" gap={.75} sx={{ px: 1.25, pb: 1 }}>
      {([['all', 'Todas'], ...(showTeam ? [['mine', 'Mías']] : []), ['pending', 'Requieren acción'], ['credit', 'En crédito'], ['finished', 'Finalizadas']] as [QuickFilter, string][])
        .map(([value, label]) => <Button key={value} size="small" variant={quickFilter === value ? 'contained' : 'outlined'} aria-pressed={quickFilter === value}
          onClick={() => { setQuickFilter(value); setPage(0); setExpanded(undefined); }}>{label}</Button>)}
    </Stack>
    <TableContainer className="responsiveTableScroll" role="region" tabIndex={0} aria-label="Tabla de cotizaciones; desplace horizontalmente para ver todas las columnas"
      sx={{ overflowX: 'auto', maxHeight: '65vh', '&:focus-visible': { outline: `2px solid ${uiPrimary}`, outlineOffset: -2 } }}>
      <Table size="small" stickyHeader aria-label="Cotizaciones" sx={{ tableLayout: 'fixed', minWidth: showTeam ? 1665 : 1475,
        '& th, & td': { borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}`, px: 1, py: .55, fontSize: 12, lineHeight: 1.4, verticalAlign: 'middle' },
        '& th': { bgcolor: uiMint, color: uiPrimaryDark, borderBottomColor: uiMintBorder, fontWeight: 700, whiteSpace: 'nowrap' },
        '& .quote-row:nth-of-type(4n + 1)': { bgcolor: uiSoft },
        '& .quote-row:hover, & .quote-row:focus-within': { bgcolor: uiMint },
        '& .quote-row[data-expanded]': { bgcolor: uiMint },
        '& .MuiIconButton-root': { border: `1px solid ${border}`, borderRadius: .5, p: .35, bgcolor: uiSurface, color: uiPrimary },
        '& .MuiIconButton-root:hover': { borderColor: uiMintBorder, bgcolor: uiMint },
        '& .MuiSvgIcon-root': { fontSize: 17 },
      }}>
        <TableHead><TableRow>{headers.map(([label, width]) => <TableCell key={label} sx={{ width }}>{label}</TableCell>)}</TableRow></TableHead>
        <TableBody>
          {visible.map(q => {
            const cash = q.creditType === 'Contado';
            const finished = ['Entregada', 'Rechazada', 'Desistida'].includes(q.status || '');
            const processUrl = q.creditApplicationId
              ? `/solicitudes-credito?solicitud=${q.creditApplicationId}&tab=pendiente`
              : `/solicitudes-credito/nueva?cotizacion=${encodeURIComponent(q.id)}`;
            const open = expanded === q.id;
            const options = q.financingOptions ?? [];
            const terms = Array.from(new Set((!q.isBundle && (q.items?.length ?? 0) > 1
              ? q.items.flatMap(i => i.financingOptions?.map(o => o.termMonths) ?? [i.termMonths])
              : options.length ? options.map(o => o.termMonths) : [q.termMonths]).filter(t => t > 0))).sort((a, b) => a - b);
            return <Fragment key={q.id}>
              <TableRow className="quote-row" data-expanded={open ? '' : undefined}>
                <TableCell><Stack direction="row" spacing={.5}>
                  <Tooltip title={open ? 'Ocultar detalle' : 'Ver detalle'}><IconButton size="small" aria-label={`${open ? 'Ocultar' : 'Ver'} detalle ${q.number}`} aria-expanded={open} aria-controls={open ? `quote-detail-${q.id}` : undefined} onClick={() => setExpanded(open ? undefined : q.id)}><ChevronRight sx={{ transform: open ? 'rotate(90deg)' : undefined }} /></IconButton></Tooltip>
                  <Tooltip title="Ver / descargar PDF"><IconButton size="small" aria-label={`Ver PDF ${q.number}`} onClick={() => onPreview(q)}><Visibility /></IconButton></Tooltip>
                  {q.nextActionUrl === '/actividades' && <Tooltip title="Registrar seguimiento"><IconButton size="small" aria-label={`Registrar seguimiento ${q.number}`} onClick={() => onFollowUp(q)}><Phone /></IconButton></Tooltip>}
                  <Tooltip title="Análisis del cliente"><IconButton size="small" aria-label={`Analizar cliente de ${q.number}`} onClick={() => onAnalyze(q)}><AutoAwesome /></IconButton></Tooltip>
                </Stack></TableCell>
                <TableCell><CellText value={customerName(q)} /></TableCell>
                <TableCell><CellText value={q.identificationNumber || '-'} /></TableCell>
                <TableCell><Chip size="small" label={cash ? 'Contado' : 'Crédito'} sx={{ height: 22, borderRadius: .5, fontSize: 11, fontWeight: 700,
                  bgcolor: cash ? uiMint : uiSoft, color: cash ? uiPrimary : uiPrimaryDark, borderLeft: '4px solid', borderLeftColor: cash ? uiPrimary : uiPrimaryDark }} /></TableCell>
                <TableCell><Chip size="small" label={q.status || 'Cotizada'} sx={{ height: 22, borderRadius: .5, fontSize: 11, fontWeight: 700,
                  bgcolor: statusTone(q.status || 'Cotizada').background, color: statusTone(q.status || 'Cotizada').color,
                  borderLeft: '4px solid', borderLeftColor: statusTone(q.status || 'Cotizada').color }} /></TableCell>
                <TableCell>
                  {!cash && (q.creditApplicationId || !finished) ? <Stack direction="row" spacing={.75} alignItems="center" sx={{ minWidth: 0 }}>
                    <Tooltip title={`${q.nextAction || 'Abrir solicitud'}${q.nextActionAt ? ` · ${date(q.nextActionAt)}` : ''}`}>
                      <Button size="small" variant="outlined" sx={{ minWidth: 0, height: 25, px: 1, py: 0, flexShrink: 0, borderRadius: 1.5,
                        fontSize: 10.5, fontWeight: 800, lineHeight: 1, textTransform: 'none', whiteSpace: 'nowrap',
                        bgcolor: uiSoft, borderColor: uiMintBorder, '&:hover': { bgcolor: uiMint, borderColor: uiPrimary } }} onClick={() => navigate(processUrl)}>
                        {q.creditApplicationId ? finished ? 'Ver expediente' : 'Continuar trámite' : 'Iniciar solicitud'}
                      </Button>
                    </Tooltip>
                    <Typography variant="caption" color="text.secondary" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 10.5 }}>
                      {q.nextAction || ''}
                    </Typography>
                  </Stack> : <Button size="small" sx={{ p: 0, textTransform: 'none', justifyContent: 'flex-start', textAlign: 'left', lineHeight: 1.25 }}
                    disabled={!q.nextActionUrl} onClick={() => {
                      if (q.nextActionUrl === '/actividades') onFollowUp(q);
                      else if (q.nextActionUrl) navigate(q.nextActionUrl);
                    }}>
                    <CellText value={`${q.nextAction || 'Sin tareas pendientes'}${q.nextActionAt ? ` · ${date(q.nextActionAt)}` : ''}`} />
                  </Button>}
                </TableCell>
                <TableCell><CellText value={q.number} /></TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{date(q.quoteDate)}</TableCell>
                {showTeam && <TableCell><CellText value={q.advisorName || '-'} /></TableCell>}
                <TableCell><CellText value={q.salesPointName || '-'} /></TableCell>
              </TableRow>
              <TableRow><TableCell colSpan={headers.length} sx={{ p: '0 !important', borderBottom: open ? undefined : '0 !important' }}>
                <Collapse in={open} timeout="auto" unmountOnExit>
                  <Box id={`quote-detail-${q.id}`} sx={{ p: 2, bgcolor: uiPage }}>
                    <Typography fontWeight={700} fontSize={13}>{q.number} · {customerName(q)}</Typography>
                    <Typography variant="body2" sx={{ mt: .5, mb: 1 }}>{q.salesPointName || 'Sin sede'} · {cash ? 'Contado' : `Tasa: ${q.salesPointRateName || 'Tasa general'}`}</Typography>
                    <Typography variant="body2" sx={{ mb: 1 }}>Valor: {money(cash ? q.estimatedTotalPayment : q.financedAmount)} · Plazos: {cash ? 'No aplica' : terms.length ? `${terms.join(' / ')} cuotas` : 'Sin simulación'} · Válida hasta: {date(q.validUntil)}</Typography>
                    <Stack direction="row" flexWrap="wrap" gap={1.5}>
                      {(!q.isBundle && q.items?.length > 1 ? q.items : [q]).map((item, index) => <Box key={index} sx={{ p: 1.5, minWidth: 250, maxWidth: 480, bgcolor: uiSurface, border: `1px solid ${border}`, borderRadius: 1 }}>
                        <Typography fontSize={13} fontWeight={700}>{q.isBundle ? 'Condiciones de todos los artículos' : item.productName}</Typography>
                        {item.promotionDiscount > 0 && <Typography fontSize={12}>Promoción: {item.promotionName || 'Descuento'} · -{money(item.promotionDiscount)}</Typography>}
                        {!cash && <>
                          <Typography fontSize={12}>Inicial completa: {money(item.downPayment)} · Financiado: {money(item.financedAmount)}</Typography>
                          {(item.financingOptions?.length ? item.financingOptions : [{ termMonths: item.termMonths, monthlyPayment: item.estimatedMonthlyPayment }]).map(option =>
                            <Stack key={option.termMonths} direction="row" justifyContent="space-between" gap={3} sx={{ mt: .5 }}><Typography fontSize={12}>{option.termMonths} cuotas</Typography><Typography fontSize={12} fontWeight={700}>{money(option.monthlyPayment)}</Typography></Stack>)}
                        </>}
                        {cash && <Typography fontSize={12}>Precio contado: {money(item.estimatedTotalPayment)}</Typography>}
                      </Box>)}
                    </Stack>
                    {q.isBundle && <Box sx={{ mt: 1 }}>{q.items.map(item => <Typography key={item.id} fontSize={12}>{item.productName} · {money(item.discountedProductPrice)}{item.promotionDiscount > 0 ? ` · ${item.promotionName || 'Descuento'}: -${money(item.promotionDiscount)}` : ''}</Typography>)}</Box>}
                    {q.notes && <Typography variant="body2" sx={{ mt: 1 }}>Observaciones: {q.notes}</Typography>}
                  </Box>
                </Collapse>
              </TableCell></TableRow>
            </Fragment>;
          })}
          {!visible.length && <TableRow><TableCell colSpan={headers.length} align="center" sx={{ py: '28px !important', color: 'text.secondary' }}>{search || quickFilter !== 'all' ? 'No hay cotizaciones que coincidan con el filtro.' : 'No hay cotizaciones registradas.'}</TableCell></TableRow>}
        </TableBody>
      </Table>
    </TableContainer>
    <TablePagination component="div" count={filtered.length} page={safePage} rowsPerPage={pageSize} rowsPerPageOptions={[10,25,50]}
      onPageChange={(_, next) => { setPage(next); setExpanded(undefined); }}
      onRowsPerPageChange={event => { setPageSize(Number(event.target.value)); setPage(0); setExpanded(undefined); }}
      labelRowsPerPage="Filas:" labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}${search ? ` (${rows.length} en total)` : ''}`}
      showFirstButton showLastButton getItemAriaLabel={type => ({ first: 'Primera página', last: 'Última página', next: 'Página siguiente', previous: 'Página anterior' }[type])}
      sx={{ bgcolor: uiSoft, borderTop: `1px solid ${border}`, '& .MuiTablePagination-toolbar': { minHeight: 48, flexWrap: 'wrap', pl: 1 }, '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': { fontSize: 12 } }} />
  </Paper>;
}
