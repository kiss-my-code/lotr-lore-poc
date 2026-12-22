// Every flag the app reads, with the value that 100% of users get in production today.
// Add each new flag here, in alphabetical order, with its production value, and remove it in the flag's cleanup task.
export const productionFlags = {
  'character-grid': false,
  'character-quiz': 'off',
  'characters-list': false,
  'home-hero': false,
  'media-library': false,
  'middle-earth-theme': false,
  'works-gallery': false,
};

export type FlagValues = typeof productionFlags;
