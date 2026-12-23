import { useEffect, useState } from 'react';
import { Alert, Autocomplete, Box, Button, Stack, TextField, Typography } from '@mui/material';
import { api } from './api';
import { parseErpQuotePrice } from './quotePayments';
import type { Product } from './types';

const minSearchLength = 2;
const priceFormat = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 2 });
const amountFormat = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
const productLabel = (item: Product) => [item.name || item.model || item.reference, item.reference, item.color]
  .filter((part, index, parts) => part && parts.indexOf(part) === index).join(' · ');
const hasStock = (item: Product) => item.erpWarehouses?.some(warehouse => warehouse.available > 0) ?? false;

export function erpQuotePrice(price: number) {
  return Number.isFinite(price) && price > 0 ? priceFormat.format(price) : 'Sin precio';
}

export function ErpQuotePriceField({ product, value, onChange }: {
  product?: Product;
  value: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string>();
  const listPrice = product?.price ?? 0;
  return <Stack spacing={.5} alignItems="flex-start" sx={{ minWidth: 0 }}>
    <TextField fullWidth size="small" label="Precio a cotizar" disabled={!product} required
      value={draft ?? (value > 0 ? amountFormat.format(value) : '')}
      inputProps={{ inputMode: 'decimal' }}
      helperText={!product ? undefined : listPrice > 0
        ? `Precio de lista ERP: ${erpQuotePrice(listPrice)}`
        : 'Sin precio de lista en el ERP.'}
      onFocus={() => setDraft(value > 0 ? String(value).replace('.', ',') : '')}
      onBlur={() => setDraft(undefined)}
      onChange={event => {
        const next = parseErpQuotePrice(event.target.value);
        if (!next) return;
        setDraft(next.draft);
        onChange(next.value);
      }} />
    {listPrice > 0 && value !== listPrice && <Button size="small" onClick={() => {
      setDraft(undefined);
      onChange(listPrice);
    }}>Usar precio de lista</Button>}
  </Stack>;
}

type SearchResult = { query: string; attempt: number; options: Product[]; failed?: true };

export function ErpQuoteProductPicker({ value, onChange }: {
  value?: Product;
  onChange: (item?: Product) => void;
}) {
  const [input, setInput] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<SearchResult>();
  const [open, setOpen] = useState(false);
  const query = input.trim();
  const canSearch = query.length >= minSearchLength;
  const current = canSearch && result?.query === query && result.attempt === attempt ? result : undefined;
  const options = current?.options ?? (value && !canSearch ? [value] : []);

  useEffect(() => {
    if (!canSearch) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      api.get<Product[]>('/api/quotes/erp-catalog', {
        params: { q: query },
        signal: controller.signal,
        timeout: 15000
      })
        .then(({ data }) => {
          if (!controller.signal.aborted) {
            const options = Array.isArray(data) ? data.filter(item => typeof item.erpArticleId === 'string' && item.erpArticleId.length > 0) : [];
            setResult({ query, attempt, options });
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setResult({ query, attempt, options: [], failed: true });
        });
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, canSearch, attempt]);

  return <Stack spacing={.75} sx={{ gridColumn: { xs: '1', sm: 'span 2' }, minWidth: 0 }}>
    <Autocomplete
      open={open && !current?.failed}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      value={value ?? null}
      options={options}
      loading={canSearch && !current}
      loadingText="Buscando artículos sincronizados…"
      clearOnBlur={false}
      noOptionsText={!canSearch ? 'Escribe al menos 2 caracteres.' : current?.failed ? 'No se pudo consultar el catálogo.'
        : 'No encontramos un artículo activo y sincronizado. Pide a un administrador que revise la sincronización en Productos.'}
      isOptionEqualToValue={(option, item) => option.erpArticleId === item.erpArticleId}
      getOptionLabel={productLabel}
      getOptionKey={option => option.erpArticleId ?? option.id}
      filterOptions={items => items}
      onInputChange={(_, next, reason) => {
        setInput(reason === 'input' ? next : '');
        if (reason === 'input' && next.trim() !== query) setResult(undefined);
      }}
      onChange={(_, product) => {
        setInput('');
        setResult(undefined);
        onChange(product ?? undefined);
      }}
      renderInput={params => <TextField {...params} label="Producto sincronizado" placeholder="Buscar por nombre o referencia"
        inputProps={{ ...params.inputProps, maxLength: 100 }}
        helperText={!value ? 'Escribe al menos 2 caracteres para buscar.'
          : input ? `Seleccionado: ${productLabel(value)}`
          : !hasStock(value) ? 'Sin existencias en el ERP. Puedes cotizar.' : undefined} />}
      renderOption={(props, product) => {
        const { key, ...optionProps } = props;
        return <Box component="li" key={key} {...optionProps} sx={{ gap: 1.25 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" fontWeight={800} noWrap>{product.name || product.model || product.reference}</Typography>
            <Typography variant="caption" color="text.secondary" noWrap display="block">
              {[product.reference, product.category, product.color].filter(Boolean).join(' · ')}
            </Typography>
            {!hasStock(product) && <Typography variant="caption" color="text.secondary" display="block">Sin existencias</Typography>}
          </Box>
          <Typography fontWeight={800} variant="body2" sx={{ flexShrink: 0 }}>{erpQuotePrice(product.price)}</Typography>
        </Box>;
      }}
    />
    {current?.failed && <Alert severity="warning" action={<Button color="inherit" size="small" onMouseDown={event => event.preventDefault()} onClick={() => {
      setOpen(true);
      setAttempt(value => value + 1);
    }}>Reintentar</Button>}>
      No se pudo consultar el precio y las existencias del ERP. Los artículos que ya seleccionaste se conservan.
    </Alert>}
  </Stack>;
}
