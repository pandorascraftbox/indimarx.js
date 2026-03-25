import { describe, expect, it } from 'vitest';
import { mmToPt, ptToMm } from '../src/units/measurement';

describe('measurement helpers', () => {
  it('converts millimeters to points', () => {
    expect(mmToPt(25.4)).toBeCloseTo(72, 5);
  });

  it('converts points to millimeters', () => {
    expect(ptToMm(72)).toBeCloseTo(25.4, 5);
  });
});
