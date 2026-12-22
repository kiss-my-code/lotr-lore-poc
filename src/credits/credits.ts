export type Credit = {
  id: string;
  title: string;
  author: string;
  license: string;
  sourceUrl: string;
  files: readonly string[];
};

const FILM_STILL = 'Film still, used with credit in an internal app';
const POSTER = 'Promotional poster, used with credit in an internal app';
const BOOK_COVER = 'Book cover, used with credit in an internal app';

const portrait = (characterId: string, name: string, author: string, fileName: string): Credit => ({
  id: `portrait-${characterId}`,
  title: `Portrait of ${name}`,
  author,
  license: FILM_STILL,
  sourceUrl: `https://lotr.fandom.com/wiki/File:${fileName}`,
  files: [`assets/images/characters/${characterId}.webp`],
});

const cover = (workId: string, title: string, author: string, license: string, sourceUrl: string): Credit => ({
  id: `cover-${workId}`,
  title: `Cover of ${title}`,
  author,
  license,
  sourceUrl,
  files: [`assets/images/works/${workId}.webp`],
});

export const credits: readonly Credit[] = [
  {
    id: 'cinzel-font',
    title: 'Cinzel font',
    author: 'Natanael Gama',
    license: 'SIL Open Font License 1.1',
    sourceUrl: 'https://fonts.google.com/specimen/Cinzel',
    files: ['assets/fonts/Cinzel-Bold.ttf'],
  },
  {
    id: 'eb-garamond-font',
    title: 'EB Garamond font',
    author: 'Georg Duffner and Octavio Pardo',
    license: 'SIL Open Font License 1.1',
    sourceUrl: 'https://fonts.google.com/specimen/EB+Garamond',
    files: ['assets/fonts/EBGaramond-Regular.ttf', 'assets/fonts/EBGaramond-SemiBold.ttf'],
  },
  {
    id: 'the-one-api',
    title: 'Character names and races',
    author: 'The One API',
    license: 'Free API, used with an access key',
    sourceUrl: 'https://the-one-api.dev',
    files: ['src/lore/main-characters.generated.ts'],
  },
  {
    id: 'ring-icon',
    title: 'Ring icon',
    author: 'Delapouite',
    license: 'CC BY 3.0, colored and placed on the app icons',
    sourceUrl: 'https://game-icons.net/1x1/delapouite/ring.html',
    files: [
      'assets/images/app-icon/icon.png',
      'assets/images/app-icon/android-icon-foreground.png',
      'assets/images/app-icon/android-icon-background.png',
      'assets/images/app-icon/android-icon-monochrome.png',
      'assets/images/app-icon/splash-icon.png',
      'assets/images/app-icon/favicon.png',
    ],
  },
  {
    id: 'home-hero',
    title: 'Mount Ngauruhoe and Mount Ruapehu seen from Mount Tongariro',
    author: 'Eusebius',
    license: 'CC BY 3.0, cropped and resized',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Le_Ngauruhoe_et_le_Ruapehu_vus_du_sommet_du_Tongariro.jpg',
    files: ['assets/images/home/hero.webp'],
  },
  portrait('5cd99d4bde30eff6ebccfc15', 'Frodo Baggins', 'New Line Cinema', 'Frodo_(FotR).png'),
  portrait('5cd99d4bde30eff6ebccfd0d', 'Samwise Gamgee', 'New Line Cinema', 'FotR_-_Sam_with_flowers.jpg'),
  portrait('5cd99d4bde30eff6ebccfc7c', 'Meriadoc Brandybuck', 'New Line Cinema', 'Merry.jpg'),
  portrait('5cd99d4bde30eff6ebccfe2e', 'Peregrin Took', 'New Line Cinema', 'Pippin.jpg'),
  portrait('5cd99d4bde30eff6ebccfea0', 'Gandalf', 'New Line Cinema', 'Gandalf.jpg'),
  portrait('5cd99d4bde30eff6ebccfbe6', 'Aragorn II Elessar', 'New Line Cinema', 'Aragorn_Close_up_-_FOTR.png'),
  portrait('5cd99d4bde30eff6ebccfd81', 'Legolas', 'New Line Cinema', 'Legolas_-_in_Two_Towers.PNG'),
  portrait('5cd99d4bde30eff6ebccfd23', 'Gimli', 'New Line Cinema', 'Gimli.png'),
  portrait('5cd99d4bde30eff6ebccfc57', 'Boromir', 'New Line Cinema', 'Seanbean_boromir.jpg'),
  portrait('5cd99d4bde30eff6ebccfe9e', 'Gollum', 'New Line Cinema', 'Gollum_-_Two_Towers.png'),
  portrait('5cd99d4bde30eff6ebccfea4', 'Saruman', 'New Line Cinema', 'Christopher_Lee_as_Saruman.jpg'),
  portrait('5cd99d4bde30eff6ebccfea5', 'Sauron', 'New Line Cinema', 'Eye_of_Sauron_-_TTT.jpg'),
  cover(
    'the-hobbit',
    'The Hobbit',
    'George Allen & Unwin',
    BOOK_COVER,
    'https://en.wikipedia.org/wiki/File:TheHobbit_FirstEdition.jpg',
  ),
  cover(
    'the-fellowship-of-the-ring',
    'The Fellowship of the Ring',
    'George Allen & Unwin',
    BOOK_COVER,
    'https://en.wikipedia.org/wiki/File:The_Fellowship_of_the_Ring_cover.gif',
  ),
  cover(
    'the-two-towers',
    'The Two Towers',
    'George Allen & Unwin',
    BOOK_COVER,
    'https://en.wikipedia.org/wiki/File:The_Two_Towers_cover.gif',
  ),
  cover(
    'the-return-of-the-king',
    'The Return of the King',
    'George Allen & Unwin',
    BOOK_COVER,
    'https://en.wikipedia.org/wiki/File:The_Return_of_the_King_cover.gif',
  ),
  cover(
    'the-fellowship-of-the-ring-movie',
    'The Lord of the Rings: The Fellowship of the Ring',
    'New Line Cinema',
    POSTER,
    'https://en.wikipedia.org/wiki/File:Lord_Rings_Fellowship_Ring.jpg',
  ),
  cover(
    'the-two-towers-movie',
    'The Lord of the Rings: The Two Towers',
    'New Line Cinema',
    POSTER,
    'https://en.wikipedia.org/wiki/File:Lord_Rings_Two_Towers.jpg',
  ),
  cover(
    'the-return-of-the-king-movie',
    'The Lord of the Rings: The Return of the King',
    'New Line Cinema',
    POSTER,
    'https://en.wikipedia.org/wiki/File:Lord_Rings_Return_King.jpg',
  ),
  cover(
    'an-unexpected-journey',
    'The Hobbit: An Unexpected Journey',
    'New Line Cinema and Metro-Goldwyn-Mayer',
    POSTER,
    'https://en.wikipedia.org/wiki/File:The_Hobbit-_An_Unexpected_Journey.jpeg',
  ),
  cover(
    'the-desolation-of-smaug',
    'The Hobbit: The Desolation of Smaug',
    'New Line Cinema and Metro-Goldwyn-Mayer',
    POSTER,
    'https://en.wikipedia.org/wiki/File:The_Hobbit_-_The_Desolation_of_Smaug_theatrical_poster.jpg',
  ),
  cover(
    'the-battle-of-the-five-armies',
    'The Hobbit: The Battle of the Five Armies',
    'New Line Cinema and Metro-Goldwyn-Mayer',
    POSTER,
    'https://en.wikipedia.org/wiki/File:The_Hobbit_-_The_Battle_of_the_Five_Armies.png',
  ),
  cover(
    'the-rings-of-power',
    'The Lord of the Rings: The Rings of Power',
    'Amazon MGM Studios',
    POSTER,
    'https://lotr.fandom.com/wiki/File:The_Rings_of_Power_Watch_Now_Poster.jpg',
  ),
];
