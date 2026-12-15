export const uiNavy = '#0d4b7d';
export const uiNavyDeep = '#0a3257';
export const uiNavyLight = '#125b94';
export const uiPrimary = '#006eb6';
export const uiPrimaryDark = '#005691';
export const uiAccent = '#8bcfff';

export const uiPage = '#f4f6f8';
export const uiSurface = '#ffffff';
export const uiSoft = '#f8fafc';
export const uiTint = '#eaf3fb';
export const uiTintBorder = '#ccdff0';
export const uiBorder = '#d7e2ee';
export const uiInputBorder = '#778ca5';
export const uiInk = '#17283b';
export const uiMuted = '#4d6177';
export const uiHeroText = '#dcecff';
export const uiHeroGradient = `linear-gradient(125deg, ${uiNavyDeep}, ${uiNavy} 65%, ${uiNavyLight})`;
export const uiCardShadow = '0 3px 14px rgba(10, 50, 87, .06)';

export const statusColors = {
  success: { bg: '#dcfce7', fg: '#166534', border: '#86efac' },
  info: { bg: '#e6f1ff', fg: '#1d4e83', border: '#b4d0ef' },
  warning: { bg: '#fef3c7', fg: '#854a06', border: '#fcd34d' },
  returned: { bg: '#fff1e6', fg: '#9a3412', border: '#fdba74' },
  error: { bg: '#fee2e2', fg: '#991b1b', border: '#fca5a5' },
  default: { bg: uiTint, fg: uiNavy, border: uiTintBorder }
} as const;

// Expose the same palette to layouts that use a plain stylesheet or SVG.
export const uiCssVariables = {
  '--crm-navy': uiNavy,
  '--crm-navy-deep': uiNavyDeep,
  '--crm-navy-light': uiNavyLight,
  '--crm-primary': uiPrimary,
  '--crm-primary-dark': uiPrimaryDark,
  '--crm-accent': uiAccent,
  '--crm-page': uiPage,
  '--crm-surface': uiSurface,
  '--crm-soft': uiSoft,
  '--crm-tint': uiTint,
  '--crm-border': uiBorder,
  '--crm-input-border': uiInputBorder,
  '--crm-ink': uiInk,
  '--crm-muted': uiMuted,
  '--crm-hero-text': uiHeroText,
  '--crm-card-shadow': uiCardShadow
};
