// LOTR-5: the Middle-earth theme. LOTR-10 to LOTR-13 import these names, so keep them.
export const colors = {
  parchment: '#F4E9D0',
  parchmentDark: '#E6D5AE',
  ink: '#2B2118',
  inkMuted: '#6B5A45',
  accent: '#8A6116',
  // Decoration only, never text on parchment.
  gold: '#C9A227',
  border: '#CDB88A',
  cardOnImage: 'rgba(244, 233, 208, 0.92)',
};

export const gradients = {
  heroOverlay: 'linear-gradient(180deg, rgba(43, 33, 24, 0) 0%, rgba(43, 33, 24, 0.85) 65%)',
  portraitFade: 'linear-gradient(180deg, rgba(244, 233, 208, 0) 60%, rgba(244, 233, 208, 1) 100%)',
};

export const shadows = {
  card: '0 4px 12px rgba(0, 0, 0, 0.35)',
};

export const fonts = {
  title: 'Cinzel-Bold',
  text: 'EBGaramond-Regular',
  textBold: 'EBGaramond-SemiBold',
};

// The look with the middle-earth-theme flag off. Removed in the flag's cleanup task.
export const plainColors = {
  textMuted: '#666',
  link: '#208AEF',
  border: '#ccc',
};
