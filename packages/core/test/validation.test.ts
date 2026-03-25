import { describe, expect, it } from 'vitest';
import { OpenIDML } from '../src';
import {
  normalizeCmyk,
  normalizeRect,
  resolveStructuredParagraphContent
} from '../src/model/validation';

describe('validation helpers', () => {
  it('normalizes rects when values are valid', () => {
    expect(normalizeRect([10, 20, 200, 300])).toEqual([10, 20, 200, 300]);
  });

  it('rejects invalid cmyk values', () => {
    expect(() => normalizeCmyk([0, 101, 0, 0])).toThrow(/between 0 and 100/);
  });

  it('rejects structured paragraph content that does not match its runs', () => {
    expect(() =>
      resolveStructuredParagraphContent({
        content: 'Mismatch',
        runs: [{ content: 'Hello ' }, { content: 'World' }]
      })
    ).toThrow(/must match the concatenated text runs/);
  });

  it('rejects structured text frames with no paragraphs', () => {
    const doc = new OpenIDML({ unit: 'mm' });
    const page = doc.addPage(100, 100);

    expect(() =>
      page.addTextFrame({
        bounds: [10, 10, 40, 90],
        paragraphs: []
      })
    ).toThrow(/at least one paragraph/);
  });
});
