import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const appDir = join(__dirname, '..', 'src', 'app');

// A # followed by 3, 4, 6 or 8 hex digits, and no more.
const hexColor = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z])/g;

const screenFiles = readdirSync(appDir, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.tsx'))
  .sort();

test.each(['#666', '#ccc', '#abcd', '#208AEF', '#F4E9D0cc'])('finds the hex color %s', (color) => {
  expect(`color: '${color}'`.match(hexColor)).toEqual([color]);
});

test.each(['#12', '#12345', '#1234567', '#208AEFG'])('does not take %s for a hex color', (text) => {
  expect(text.match(hexColor)).toBeNull();
});

test('reads the screen files of src/app', () => {
  expect(screenFiles).toContain('_layout.tsx');
  expect(screenFiles.length).toBeGreaterThan(1);
});

// LOTR-5: colors come from src/theme/ only.
test('has no hex color in any .tsx file under src/app', () => {
  const hexColorsByFile = screenFiles
    .map((file) => ({ file, hexColors: readFileSync(join(appDir, file), 'utf8').match(hexColor) ?? [] }))
    .filter(({ hexColors }) => hexColors.length > 0);

  expect(hexColorsByFile).toEqual([]);
});
