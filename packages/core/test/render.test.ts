import { describe, expect, it } from 'vitest';
import { OpenIDML, renderDocumentSnapshotToSvg } from '../src';

describe('snapshot svg renderer', () => {
  it('renders a page snapshot with guides, grid, and content frames', () => {
    const doc = new OpenIDML({ unit: 'mm', bleed: 3 });
    doc.addSwatch('BrandRed', [0, 100, 100, 0]);
    doc.setDocumentGrid({
      horizontalSpacing: 10,
      verticalSpacing: 10,
      baselineStart: 5,
      baselineDivision: 5,
      showDocumentGrid: true,
      showBaselineGrid: true
    });

    const page = doc.addPage(100, 100);
    page.addGuide({
      orientation: 'vertical',
      position: 20,
      name: 'Column 1'
    });
    page.addTextFrame({
      content: 'Kalender 2026',
      bounds: [10, 10, 30, 80],
      fillColor: 'BrandRed'
    });
    page.addRectangle({
      bounds: [35, 10, 50, 40],
      fillColor: 'BrandRed',
      strokeColor: 'Black',
      strokeWeight: 0.5
    });
    page.addImageFrame({
      data: new Uint8Array([1, 2, 3]),
      fileName: 'cover.png',
      mimeType: 'image/png',
      bounds: [55, 10, 85, 45]
    });

    const svg = renderDocumentSnapshotToSvg(doc.toSnapshot());

    expect(svg).toContain('<svg');
    expect(svg).toContain('Kalender 2026');
    expect(svg).toContain('cover.png');
    expect(svg).toContain('stroke-dasharray="6 4"');
    expect(svg).toContain('#ff0000');
  });

  it('renders a requested page index and can suppress labels', () => {
    const doc = new OpenIDML({ unit: 'mm' });
    doc.addPage(100, 100).addTextFrame({
      content: 'First page',
      bounds: [10, 10, 25, 60]
    });
    doc.addPage(100, 100).addTextFrame({
      content: 'Second page',
      bounds: [10, 10, 25, 60]
    });

    const svg = renderDocumentSnapshotToSvg(doc.toSnapshot(), {
      pageIndex: 1,
      showLabels: false
    });

    expect(svg).toContain('<svg');
    expect(svg).not.toContain('First page');
    expect(svg).not.toContain('Second page');
  });
});
