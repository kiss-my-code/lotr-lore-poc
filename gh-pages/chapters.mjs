export const site = {
  title: 'Middle-earth Lore',
  eyebrow: 'Build your own agentic software factory',
  tagline: 'Agents take each Jira ticket of an Expo app to every phone. People make the calls.',
  repository: 'https://github.com/kiss-my-code/lotr-lore-poc',
};

export const parts = [
  {
    title: 'What you will build',
    chapters: [
      {
        slug: 'welcome',
        title: 'An unexpected proposal',
        promise: 'Why we built a small Middle-earth app, and what it had to prove',
      },
      {
        slug: 'the-journey',
        title: 'There and back again',
        promise: 'Follow LOTR-2 through every step of the flow, from its plan to every user',
        layout: 'flow',
      },
    ],
  },
  {
    title: 'Build your own',
    note: 'These steps come from how we set up this project. Nobody has replayed them on a second project yet, so expect a few surprises.',
    chapters: [
      {
        slug: 'accounts-and-keys',
        title: 'Keys to many doors',
        promise: 'Create every account and token in your browser. Nothing to install yet',
      },
      {
        slug: 'your-machine',
        title: 'Pack your bags',
        promise: 'Install the command line tools and Node, and log in once',
      },
      {
        slug: 'your-copy-of-the-app',
        title: 'A home of your own',
        promise: 'Copy the app, add your IDs, and push it to GitHub with its rules',
      },
      {
        slug: 'expo',
        title: 'Builds in the clouds',
        promise: 'Link the Expo project and start the first cloud build',
      },
      {
        slug: 'the-agents',
        title: 'Gather the fellowship',
        promise: 'Create the agents, give each one only its own keys, and start the Dispatcher',
      },
      {
        slug: 'first-ticket',
        title: 'The first step on the road',
        promise: 'Write a ticket that the Coach accepts on the first try',
      },
      {
        slug: 'android-emulator',
        title: 'See it with your own eyes',
        promise: 'Optional: run the app on an Android emulator on your Mac',
      },
    ],
  },
  {
    title: 'Before a real app',
    chapters: [
      {
        slug: 'where-people-decide',
        title: 'Who holds the keys',
        promise: 'The three calls people make, and the rules that limit every agent',
      },
      {
        slug: 'before-production',
        title: 'Beyond the POC',
        promise: 'The shortcuts a real app must fix first',
      },
    ],
  },
];

export const referencePages = [
  {
    slug: 'flow-reference',
    title: 'Flow reference',
    description: 'The exact rules: what the Dispatcher checks, what each agent does, budgets, cost per ticket, credentials, device proof and the smoke run.',
  },
  {
    slug: 'tester-releases',
    title: 'Tester releases',
    description: 'How non-dev testers get the app on their phones through TestFlight and Play internal testing, with no store review.',
  },
];
