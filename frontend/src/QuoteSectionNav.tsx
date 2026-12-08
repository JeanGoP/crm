import { useEffect, useRef, useState } from 'react';
import { Box, Button } from '@mui/material';
import { uiBorder, uiMint, uiMintBorder, uiPrimary, uiPrimaryDark, uiSurface } from './designTokens';

export const quoteSections = [
  { id: 'quote-client', label: 'Cliente' },
  { id: 'quote-items', label: 'Artículos y pago' },
  { id: 'quote-summary', label: 'Resumen' }
] as const;

type QuoteSectionId = typeof quoteSections[number]['id'];

export function QuoteSectionNav() {
  const nav = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState<QuoteSectionId>(quoteSections[0].id);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!nav.current) return;
      // Allow for the gap below the pinned nav so the intended heading is picked.
      const boundary = nav.current.getBoundingClientRect().bottom + 32;
      let section: QuoteSectionId = quoteSections[0].id;
      for (const { id } of quoteSections) {
        const heading = document.getElementById(id);
        if (heading && heading.getBoundingClientRect().top <= boundary) section = id;
      }
      const summary = document.getElementById(quoteSections[2].id);
      if (window.scrollY > 0 && summary && summary.getBoundingClientRect().top < window.innerHeight
        && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        section = quoteSections[2].id;
      }
      setCurrent((previous) => previous === section ? previous : section);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const goToSection = (id: QuoteSectionId) => {
    const heading = document.getElementById(id);
    if (!heading) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    setCurrent(id);
  };

  return (
    <Box component="nav" ref={nav} aria-label="Secciones de la cotización" sx={{
      position: 'sticky', top: '64px', zIndex: 2,
      display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      gap: { xs: .5, sm: .75 }, p: .75,
      bgcolor: uiSurface, border: `1px solid ${uiBorder}`, borderRadius: 2,
      maxWidth: { sm: 560 }, width: '100%'
    }}>
      {quoteSections.map(({ id, label }, index) => (
        <Button key={id} type="button" size="small" aria-current={current === id ? 'location' : undefined}
          onClick={() => goToSection(id)} sx={{
            minWidth: 0, minHeight: 38, px: { xs: .5, sm: 1 }, gap: .75, lineHeight: 1.15,
            fontSize: { xs: '0.75rem', sm: '0.875rem' },
            border: '1px solid transparent', color: uiPrimaryDark, textAlign: 'center',
            '&[aria-current]': { bgcolor: uiMint, borderColor: uiMintBorder },
            '&:hover': { bgcolor: uiMint },
            '&.Mui-focusVisible': { outline: `2px solid ${uiPrimary}`, outlineOffset: 1 }
          }}>
          <Box component="span" aria-hidden="true" sx={{
            display: { xs: 'none', sm: 'inline-grid' }, placeItems: 'center',
            width: 20, height: 20, flexShrink: 0, borderRadius: '50%',
            bgcolor: current === id ? uiPrimary : uiMint, color: current === id ? uiSurface : uiPrimaryDark,
            fontSize: '.6875rem'
          }}>{index + 1}</Box>
          {label}
        </Button>
      ))}
    </Box>
  );
}
