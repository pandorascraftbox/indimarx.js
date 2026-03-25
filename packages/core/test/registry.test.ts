import { describe, expect, it } from 'vitest';
import { UidRegistry } from '../src/registry/uid-registry';

describe('UidRegistry', () => {
  it('creates unique ids', () => {
    const registry = new UidRegistry();
    expect(registry.next()).not.toBe(registry.next());
  });
});
