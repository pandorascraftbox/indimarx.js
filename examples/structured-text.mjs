import { InDiMarx } from '@aik3n/indimarx';

const doc = new InDiMarx({
  unit: 'mm',
  bleed: 3,
  documentName: 'Structured Text Demo'
});

doc.addCharacterStyle('Body', {
  fillColor: 'Black',
  pointSize: 10
});

doc.addCharacterStyle('Accent', {
  basedOn: 'Body',
  underline: true,
  tracking: 15
});

doc.addParagraphStyle('BodyCopy', {
  spaceAfter: 4
});

doc.addPage(210, 297).addTextFrame({
  bounds: [20, 20, 95, 150],
  characterStyle: 'Body',
  paragraphStyle: 'BodyCopy',
  paragraphs: [
    {
      runs: [
        { content: 'Hello ' },
        { content: 'InDiMarx', characterStyle: 'Accent' },
        { content: ' from Aik3n.' }
      ]
    },
    {
      content:
        'This second paragraph uses the default body style inherited from the text frame.'
    }
  ]
});

const buffer = await doc.save();
console.log(`Generated ${buffer.byteLength} bytes of IDML output.`);
