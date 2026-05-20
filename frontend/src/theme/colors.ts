// Centralised color palette for PriorityPing
export const Colors = {
  // Background layers
  bg: '#0a0a0f',
  surface: '#111118',
  surface2: '#18181f',
  surface3: '#1e1e28',
  card: '#14141c',

  // Borders
  border: 'rgba(255,255,255,0.07)',
  border2: 'rgba(255,255,255,0.14)',

  // Text
  text: '#e8e8f0',
  textMuted: '#6b6b80',
  textDim: '#3a3a4a',
  white: '#ffffff',

  // Brand / Accent
  green: '#22c55e',
  greenDim: 'rgba(34,197,94,0.12)',
  greenGlow: 'rgba(34,197,94,0.25)',

  // Priority colors
  high: '#f87171',       // coral/red — high priority
  highDim: 'rgba(248,113,113,0.12)',
  medium: '#fbbf24',     // amber — medium priority
  mediumDim: 'rgba(251,191,36,0.12)',
  low: '#6b6b80',        // muted gray — low priority
  lowDim: 'rgba(107,107,128,0.12)',

  // Category accent colors
  purple: '#a78bfa',
  purpleDim: 'rgba(167,139,250,0.12)',
  teal: '#2dd4bf',
  tealDim: 'rgba(45,212,191,0.12)',
  blue: '#60a5fa',
  blueDim: 'rgba(96,165,250,0.12)',
  amber: '#fbbf24',
  amberDim: 'rgba(251,191,36,0.12)',
  coral: '#f87171',
  coralDim: 'rgba(248,113,113,0.12)',
};

// Category → color mapping
export const CategoryColors: Record<string, string> = {
  assignment: Colors.purple,
  exam: Colors.coral,
  meeting: Colors.teal,
  announcement: Colors.blue,
  urgent: Colors.high,
  fees: Colors.amber,
  placements: Colors.green,
  events: Colors.purple,
  other: Colors.textMuted,
  spam: Colors.textDim,
};

// Priority → color mapping
export const PriorityColors: Record<string, string> = {
  high: Colors.high,
  medium: Colors.medium,
  low: Colors.low,
};

export const PriorityDimColors: Record<string, string> = {
  high: Colors.highDim,
  medium: Colors.mediumDim,
  low: Colors.lowDim,
};
