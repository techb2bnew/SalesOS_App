// Colours follow the web app (base2brand-sales-os/src/index.css).
export const colors = {
  background: '#09090B',
  card: '#121214',
  raised: '#1C1C1F',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.16)',
  text: '#EDEDED',
  textMuted: '#A1A1AA',
  textFaint: '#8A8A94',
  primary: '#5E6AD2',
  primaryText: '#A5B4FC',
  cyan: '#67E8F9',
  green: '#6EE7B7',
  amber: '#FCD34D',
  red: '#FCA5A5',
  pink: '#F9A8D4',
};

// PostScript names on iOS and file names on Android, so they must match both.
export const fonts = {
  regular: 'Manrope-Regular',
  medium: 'Manrope-Medium',
  semibold: 'Manrope-SemiBold',
  bold: 'Manrope-Bold',
};

export type Tone =
  | 'neutral'
  | 'indigo'
  | 'cyan'
  | 'green'
  | 'amber'
  | 'red'
  | 'pink';

export const tones: Record<
  Tone,
  { text: string; background: string; border: string }
> = {
  neutral: {
    text: colors.textMuted,
    background: 'rgba(255,255,255,0.04)',
    border: 'rgba(255,255,255,0.12)',
  },
  indigo: {
    text: '#C7D2FE',
    background: 'rgba(129,140,248,0.14)',
    border: 'rgba(129,140,248,0.4)',
  },
  cyan: {
    text: '#A5F3FC',
    background: 'rgba(34,211,238,0.1)',
    border: 'rgba(34,211,238,0.3)',
  },
  green: {
    text: '#A7F3D0',
    background: 'rgba(52,211,153,0.12)',
    border: 'rgba(52,211,153,0.35)',
  },
  amber: {
    text: '#FDE68A',
    background: 'rgba(251,191,36,0.14)',
    border: 'rgba(251,191,36,0.45)',
  },
  red: {
    text: '#FECACA',
    background: 'rgba(248,113,113,0.12)',
    border: 'rgba(248,113,113,0.35)',
  },
  pink: {
    text: '#FBCFE8',
    background: 'rgba(244,114,182,0.1)',
    border: 'rgba(244,114,182,0.3)',
  },
};
