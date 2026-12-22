import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { credits } from '@/credits/credits';

const repoRoot = join(__dirname, '..');

const creditedFolders = [
  'assets/fonts',
  'assets/images/app-icon',
  'assets/images/home',
  'assets/images/characters',
  'assets/images/works',
  'assets/animations',
];

const filesIn = (folder: string) =>
  existsSync(join(repoRoot, folder)) ? readdirSync(join(repoRoot, folder)).map((name) => `${folder}/${name}`) : [];

const creditedFiles = credits.flatMap((credit) => credit.files);

test('has a unique id for each credit', () => {
  const ids = credits.map((credit) => credit.id);
  expect(new Set(ids).size).toBe(ids.length);
});

test.each(credits)('$id has no empty field', (credit) => {
  expect([credit.title, credit.author, credit.license, credit.sourceUrl].every((value) => value.trim() !== '')).toBe(
    true,
  );
  expect(credit.files.length).toBeGreaterThan(0);
});

test.each(credits)('$id has an https source', (credit) => {
  expect(credit.sourceUrl.startsWith('https://')).toBe(true);
});

test('credits only files that exist', () => {
  expect(creditedFiles.filter((file) => !existsSync(join(repoRoot, file)))).toEqual([]);
});

test('credits every file of the credited folders exactly once', () => {
  const timesCredited = creditedFiles.reduce(
    (counts, file) => counts.set(file, (counts.get(file) ?? 0) + 1),
    new Map<string, number>(),
  );
  const notCreditedOnce = creditedFolders
    .flatMap(filesIn)
    .filter((file) => timesCredited.get(file) !== 1);
  expect(notCreditedOnce).toEqual([]);
});
