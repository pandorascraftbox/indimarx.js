import { mkdir, writeFile } from 'node:fs/promises';
import { InDiMarx, renderDocumentSnapshotToSvg } from '@aik3n/indimarx';

const outputDir = new URL('../dist/', import.meta.url);

await mkdir(outputDir, { recursive: true });

const doc = new InDiMarx({ unit: 'mm', bleed: 3 });
doc.addSwatch('BrandRed', [0, 100, 100, 0]);
doc.addSwatch('BrandBlue', [100, 60, 0, 0]);
doc.setDocumentGrid({
  baselineStart: 5,
  baselineDivision: 5,
  horizontalSpacing: 10,
  verticalSpacing: 10,
  showBaselineGrid: true,
  showDocumentGrid: true
});
doc.addCharacterStyle('Headline', {
  fillColor: 'BrandRed',
  pointSize: 28,
  leading: 30,
  tracking: 20
});
doc.addParagraphStyle('Lead', {
  spaceAfter: 4,
  justification: 'LeftAlign'
});

const page = doc.addPage(210, 297);
page.addGuide({
  orientation: 'vertical',
  position: 30,
  name: 'Left column'
});
page.addGuide({
  orientation: 'vertical',
  position: 100,
  name: 'Right column'
});
page.addTextFrame({
  bounds: [18, 18, 50, 180],
  fillColor: 'BrandRed',
  characterStyle: 'Headline',
  paragraphStyle: 'Lead',
  paragraphs: [
    {
      runs: [
        { content: 'InDiMarx', characterStyle: 'Headline' },
        {
          content: ' Playground',
          fillColor: 'BrandBlue',
          tracking: 30,
          underline: true
        }
      ]
    }
  ]
});
page.addTextFrame({
  paragraphs: [
    {
      content:
        'This preview is generated from a real InDiMarx document snapshot.'
    },
    {
      runs: [
        { content: 'Inline runs can now carry ', pointSize: 11 },
        {
          content: 'local overrides',
          fillColor: 'BrandRed',
          underline: true,
          tracking: 20
        },
        { content: ' beyond named styles.' }
      ]
    }
  ],
  bounds: [60, 18, 112, 160]
});
page.addRectangle({
  bounds: [126, 18, 220, 180],
  fillColor: 'BrandBlue',
  strokeColor: 'Black',
  strokeWeight: 0.75
});
page.addImageFrame({
  data: new Uint8Array([137, 80, 78, 71]),
  fileName: 'calendar-cover.png',
  mimeType: 'image/png',
  bounds: [140, 110, 230, 175]
});

const snapshot = doc.toSnapshot();
const svg = renderDocumentSnapshotToSvg(snapshot, {
  background: '#f7f2e8',
  padding: 28
});

await writeFile(
  new URL('./demo-snapshot.json', outputDir),
  `${JSON.stringify(snapshot, null, 2)}\n`,
  'utf8'
);
await writeFile(new URL('./demo-preview.svg', outputDir), svg, 'utf8');
