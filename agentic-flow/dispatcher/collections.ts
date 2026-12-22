export const groupBy = <T>(items: ReadonlyArray<T>, keyOf: (item: T) => string | undefined) => {
  const groups = new Map<string, ReadonlyArray<T>>();
  items.forEach((item) => {
    const key = keyOf(item);
    if (key !== undefined) {
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
  });
  return groups;
};

export const ticketKeyOfBranch = (branch: string) => branch.split('/')[0]?.toUpperCase();

const TICKET_KEY = /\b[A-Z][A-Z0-9]*-\d+/;

export const ticketKeyIn = (text: string) => TICKET_KEY.exec(text)?.[0];
