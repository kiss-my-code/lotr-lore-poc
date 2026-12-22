import { productionFlags } from '../test-utils/production-flags';

test('lists the production flags in alphabetical order, so parallel tickets add their flag on different lines', () => {
  const keys = Object.keys(productionFlags);

  expect(keys).toEqual([...keys].sort());
});
