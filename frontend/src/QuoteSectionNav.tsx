import { useEffect, useRef, useState } from 'react';
import { Box, Button } from '@mui/material';
import { uiBorder, uiMint, uiMintBorder, uiPrimary, uiPrimaryDark, uiSurface } from './designTokens';

export type DraftSection = { id: string; label: string };

export const quoteSections = [
  { id: 'quote-client', label: 'Cliente' },
  { id: 'quote-items', label: 'Artículos y pago' },
  { id: 'quote-summary', label: 'Resumen' }
] as const;

export function QuoteSectionNav({ sections = quoteSections, label = 'Secciones de la cotización' }: {
  sections?: readonly DraftSection[];
  label?: string;
}) {
  const nav = useRef<HTMLElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const currentRef = useRef<string | undefined>(sections[0]?.id);
  const [current, setCurrent] = useState<string | undefined>(currentRef.current);

  const updateCurrent = (id: string | undefined) => {
    if (currentRef.current === id) return;
    currentRef.current = id;
    setCurrent(id);
  };

  const revealCurrent = () => {
    const list = strip.current;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    const button = list.querySelector('[aria-current="location"]');
    if (!button) return;
    const listRect = list.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    // Scroll only the strip; don't move the document away from the active heading.
    if (buttonRect.left < listRect.left + 4) list.scrollLeft += buttonRect.left - listRect.left - 4;
    else if (buttonRect.right > listRect.right - 4) list.scrollLeft += buttonRect.right - listRect.right + 4;
  };

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!nav.current) return;
      // Allow for the gap below the pinned nav so the intended heading is picked.
      const boundary = nav.current.getBoundingClientRect().bottom + 32;
      let section: string | undefined = sections[0]?.id;
      for (const { id } of sections) {
        const heading = document.getElementById(id);
        if (heading && heading.getBoundingClientRect().top <= boundary) section = id;
      }
      const lastId = sections[sections.length - 1]?.id;
      const last = lastId && document.getElementById(lastId);
      if (window.scrollY > 0 && last && last.getBoundingClientRect().top < window.innerHeight
        && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        section = lastId;
      }
      updateCurrent(section);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const onResize = () => { revealCurrent(); schedule(); };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', onResize);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [sections]);

  useEffect(revealCurrent, [current]);

  const goToSection = (id: string) => {
    const heading = document.getElementById(id);
    if (!heading) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    updateCurrent(id);
  };

  const wide = sections.length > 3;
  if (!sections.length) return null;

  return (
    <Box component="nav" ref={nav} aria-label={label} sx={{
      position: 'sticky', top: '64px', zIndex: 2,
      bgcolor: uiSurface, border: `1px solid ${uiBorder}`, borderRadius: 2,
      maxWidth: { sm: wide ? 860 : 560 }, width: '100%', minWidth: 0
    }}>
      <Box ref={strip} className={wide ? 'responsiveTableScroll' : undefined} sx={{
        display: { xs: wide ? 'flex' : 'grid', md: 'grid' },
        gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))`,
        gap: { xs: .5, sm: .75 }, p: .75,
        overflowX: wide ? { xs: 'auto', md: 'visible' } : undefined
      }}>
      {sections.map(({ id, label: sectionLabel }, index) => (
        <Button key={id} type="button" size="small" aria-current={current === id ? 'location' : undefined}
          onClick={() => goToSection(id)} sx={{
            minWidth: 0, minHeight: wide ? { xs: 44, sm: 38 } : 38, px: { xs: wide ? .65 : .5, sm: 1 },
            flex: wide ? { xs: '1 0 auto', md: undefined } : undefined, gap: .75, lineHeight: 1.15,
            fontSize: { xs: '0.75rem', sm: '0.875rem' },
            whiteSpace: wide ? { xs: 'nowrap', md: 'normal' } : undefined,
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
          {sectionLabel}
        </Button>
      ))}
      </Box>
    </Box>
  );
}
