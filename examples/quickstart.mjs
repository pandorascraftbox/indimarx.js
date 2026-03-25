import { writeFile } from 'node:fs/promises';
import { InDiMarx } from '@aik3n/indimarx';

const doc = new InDiMarx({
  unit: 'mm',
  bleed: 3,
  documentName: 'Kalender Demo'
});
doc.addSwatch('BrandRed', [0, 100, 100, 0]);

const page = doc.addPage(841, 1189);
page.addTextFrame({
  content: 'Kalender 2026',
  bounds: [10, 10, 200, 50],
  fillColor: 'BrandRed'
});

const buffer = await doc.save();
await writeFile(new URL('./quickstart.idml', import.meta.url), buffer);

console.log(`Wrote ${buffer.length} bytes to examples/quickstart.idml`);
