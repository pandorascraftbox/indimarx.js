import { mkdir, writeFile } from 'node:fs/promises';
import { InDiMarx, renderDocumentSnapshotToSvg } from '@aik3n/indimarx';

const outputDir = new URL('../dist/', import.meta.url);
await mkdir(outputDir, { recursive: true });

const scenarios = [
  createPosterScenario(),
  createCalendarScenario(),
  createLabelScenario()
];

await writeFile(
  new URL('./showcase-data.json', outputDir),
  `${JSON.stringify(scenarios, null, 2)}\n`,
  'utf8'
);

function createPosterScenario() {
  const doc = new InDiMarx({ unit: 'mm', bleed: 3 });
  doc.addSwatch('BrandRed', [0, 100, 100, 0]);
  doc.addSwatch('BrandBlue', [100, 60, 0, 0]);
  doc.addCharacterStyle('PosterHeadline', {
    fillColor: 'BrandRed',
    pointSize: 34,
    leading: 36
  });
  const page = doc.addPage(594, 841);
  page.addTextFrame({
    bounds: [22, 24, 96, 280],
    characterStyle: 'PosterHeadline',
    paragraphs: [
      {
        runs: [
          { content: 'Spring Systems\n', characterStyle: 'PosterHeadline' },
          { content: 'Conference 2026', fillColor: 'BrandBlue', pointSize: 28 }
        ]
      }
    ]
  });
  page.addRectangle({
    bounds: [120, 24, 430, 300],
    fillColor: 'BrandBlue'
  });
  return buildScenarioResult(
    'Poster campaign',
    'Large-format event poster with headline hierarchy and bold brand color blocking.',
    doc
  );
}

function createCalendarScenario() {
  const doc = new InDiMarx({ unit: 'mm', bleed: 3 });
  doc.addSwatch('CalendarBlack', [0, 0, 0, 100]);
  doc.addPage(420, 297).addTextFrame({
    bounds: [16, 16, 48, 180],
    paragraphs: [
      {
        runs: [
          {
            content: 'Editorial Calendar 2026',
            fillColor: 'CalendarBlack',
            pointSize: 22
          }
        ]
      }
    ]
  });
  return buildScenarioResult(
    'Calendar spread',
    'Planning-oriented layout foundation for yearly and monthly calendar modules.',
    doc
  );
}

function createLabelScenario() {
  const doc = new InDiMarx({ unit: 'mm', bleed: 2 });
  doc.addSwatch('SignalRed', [0, 95, 85, 0]);
  doc.addPage(100, 60).addRectangle({
    bounds: [4, 4, 56, 96],
    fillColor: 'SignalRed'
  });
  doc.addPage(100, 60).addTextFrame({
    bounds: [10, 10, 28, 90],
    paragraphs: [
      {
        runs: [{ content: 'Batch A-14', pointSize: 14, fillColor: 'Black' }]
      }
    ]
  });
  return buildScenarioResult(
    'Packaging label',
    'Compact label scenario for industrial packaging and production markings.',
    doc
  );
}

function buildScenarioResult(title, description, doc) {
  const snapshot = doc.toSnapshot();
  const svg = renderDocumentSnapshotToSvg(snapshot, {
    background: '#fffdfa',
    padding: 24
  });
  return {
    title,
    description,
    snapshot,
    svg,
    exampleCode: `const doc = new InDiMarx({ unit: 'mm' });\n// ${title}\nconst buffer = await doc.save();`
  };
}
