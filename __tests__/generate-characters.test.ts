import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(__dirname, '..');
const outputFile = path.join(rootDir, 'src/lore/main-characters.generated.ts');

// Replaces fetch in the script process, so no test reaches the network.
const stubFetch = (status: number, body: string): string =>
  `data:text/javascript,globalThis.fetch = async () => new Response('${body}', { status: ${status} });`;

const runScript = (env: Record<string, string>, status: number, body = '{}') =>
  spawnSync(process.execPath, ['--import', stubFetch(status, body), 'scripts/generate-characters.ts'], {
    cwd: rootDir,
    env: { NODE_ENV: 'test', PATH: process.env.PATH ?? '', ...env },
    encoding: 'utf8',
  });

test('fails and writes nothing when THE_ONE_API_KEY is missing', () => {
  const before = readFileSync(outputFile, 'utf8');

  const result = runScript({}, 200);

  expect(result.status).toBe(1);
  expect(result.stderr).toContain('generate:characters failed: THE_ONE_API_KEY is not set');
  expect(readFileSync(outputFile, 'utf8')).toBe(before);
});

test('fails and writes nothing when the API answers with a non-2xx status', () => {
  const before = readFileSync(outputFile, 'utf8');

  const result = runScript({ THE_ONE_API_KEY: 'test-key' }, 401);

  expect(result.status).toBe(1);
  expect(result.stderr).toContain('generate:characters failed: The One API answered 401');
  expect(result.stderr).not.toContain('test-key');
  expect(result.stdout).not.toContain('test-key');
  expect(readFileSync(outputFile, 'utf8')).toBe(before);
});

test('fails and writes nothing when the API answer is not valid JSON', () => {
  const before = readFileSync(outputFile, 'utf8');

  const result = runScript({ THE_ONE_API_KEY: 'test-key' }, 200, '<html>');

  expect(result.status).toBe(1);
  expect(result.stderr).toContain('generate:characters failed: The One API answer is not valid JSON');
  expect(readFileSync(outputFile, 'utf8')).toBe(before);
});
