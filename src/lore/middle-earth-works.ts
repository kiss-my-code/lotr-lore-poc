export type MiddleEarthWork = {
  id: string;
  kind: 'book' | 'movie' | 'tv-show';
  title: string;
  year: number;
  summary: string;
};

// The main works of the Middle-earth story, by kind, and by year inside each kind.
export const middleEarthWorks: readonly MiddleEarthWork[] = [
  {
    id: 'the-hobbit',
    kind: 'book',
    title: 'The Hobbit',
    year: 1937,
    summary:
      'Bilbo Baggins, a hobbit who loves his quiet home, joins thirteen dwarves and the wizard Gandalf to win back a treasure from the dragon Smaug.',
  },
  {
    id: 'the-fellowship-of-the-ring',
    kind: 'book',
    title: 'The Fellowship of the Ring',
    year: 1954,
    summary: 'Frodo Baggins leaves the Shire with a dangerous ring, and nine companions set out together to destroy it.',
  },
  {
    id: 'the-two-towers',
    kind: 'book',
    title: 'The Two Towers',
    year: 1954,
    summary:
      'The companions are split up, some fight the armies of Saruman, and Frodo and Sam walk toward Mordor with Gollum as their guide.',
  },
  {
    id: 'the-return-of-the-king',
    kind: 'book',
    title: 'The Return of the King',
    year: 1955,
    summary:
      'The free peoples make a last stand against Sauron while Frodo and Sam reach Mount Doom to destroy the Ring.',
  },
  {
    id: 'the-fellowship-of-the-ring-movie',
    kind: 'movie',
    title: 'The Lord of the Rings: The Fellowship of the Ring',
    year: 2001,
    summary: 'Frodo receives the One Ring and leaves the Shire with eight companions to take it to Mordor.',
  },
  {
    id: 'the-two-towers-movie',
    kind: 'movie',
    title: 'The Lord of the Rings: The Two Towers',
    year: 2002,
    summary:
      'The fellowship is broken, the war against Saruman reaches Helm\'s Deep, and Frodo and Sam follow Gollum.',
  },
  {
    id: 'the-return-of-the-king-movie',
    kind: 'movie',
    title: 'The Lord of the Rings: The Return of the King',
    year: 2003,
    summary: 'Gondor faces the armies of Mordor while Frodo and Sam climb Mount Doom.',
  },
  {
    id: 'an-unexpected-journey',
    kind: 'movie',
    title: 'The Hobbit: An Unexpected Journey',
    year: 2012,
    summary: 'Bilbo leaves the Shire with Gandalf and thirteen dwarves to take back their home in the Lonely Mountain.',
  },
  {
    id: 'the-desolation-of-smaug',
    kind: 'movie',
    title: 'The Hobbit: The Desolation of Smaug',
    year: 2013,
    summary: 'The company crosses Mirkwood and Lake-town, and Bilbo meets the dragon Smaug inside the mountain.',
  },
  {
    id: 'the-battle-of-the-five-armies',
    kind: 'movie',
    title: 'The Hobbit: The Battle of the Five Armies',
    year: 2014,
    summary: 'Men, elves and dwarves fight over the treasure of the mountain when an army of orcs arrives.',
  },
  {
    id: 'the-rings-of-power',
    kind: 'tv-show',
    title: 'The Lord of the Rings: The Rings of Power',
    year: 2022,
    summary: 'Thousands of years before the books, the Rings of Power are made and Sauron rises again.',
  },
];
