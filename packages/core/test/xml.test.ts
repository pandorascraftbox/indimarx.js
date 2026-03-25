import { describe, expect, it } from 'vitest';
import { OpenIDML } from '../src/api/open-idml';
import {
  createLayoutDefaultsFactory,
  createTextStyleDefaultsFactory
} from '../src';
import { generateDesignMapXml } from '../src/xml/designmap';
import { generateContainerXml } from '../src/xml/container';
import { generateBackingStoryXml } from '../src/xml/backing-story';
import { generateLayersXml } from '../src/xml/layers';
import { generateMasterSpreadXml } from '../src/xml/master-spread';
import {
  generateGraphicXml,
  generateLinksXml,
  generatePreferencesXml,
  generateStylesXml
} from '../src/xml/resources';
import { generateSpreadXml } from '../src/xml/spread';
import { generateStoryXml } from '../src/xml/story';
import { generateTagsXml } from '../src/xml/tags';
import { PartRegistry } from '../src/registry/part-registry';
import JSZip from 'jszip';

function expectDefined<T>(value: T | undefined): T {
  expect(value).toBeDefined();
  return value as T;
}

describe('xml generation', () => {
  it('generates story and spread xml with consistent story references', () => {
    const doc = new OpenIDML({ unit: 'mm', bleed: 3 });
    doc.addSwatch('BrandRed', [0, 100, 100, 0]);
    doc.addCharacterStyle('Emphasis', {
      fillColor: 'BrandRed',
      pointSize: 14
    });
    doc.addParagraphStyle('BodyCopy', {
      spaceBefore: 2,
      spaceAfter: 4
    });
    const page = doc.addPage(841, 1189);
    page.addTextFrame({
      content: 'Kalender 2026',
      bounds: [10, 10, 200, 50],
      fillColor: 'BrandRed',
      characterStyle: 'Emphasis',
      paragraphStyle: 'BodyCopy'
    });

    const document = doc.toDocumentModel();
    const story = expectDefined(document.stories[0]);
    const pageModel = expectDefined(document.pages[0]);
    const storyXml = generateStoryXml(story);
    const spreadXml = generateSpreadXml(pageModel, document);
    const stylesXml = generateStylesXml(document);

    expect(storyXml).toContain('Kalender 2026');
    expect(spreadXml).toContain(story.self);
    expect(spreadXml).toContain('BrandRed');
    expect(storyXml).toContain('AppliedCharacterStyle');
    expect(storyXml).toContain('AppliedParagraphStyle');
    expect(spreadXml).toContain('PathGeometry');
    expect(spreadXml).toContain('TextFramePreference');
    expect(stylesXml).toContain('Emphasis');
    expect(stylesXml).toContain('BodyCopy');
  });

  it('splits multiline story content into paragraph style ranges', () => {
    const doc = new OpenIDML({ unit: 'mm' });
    doc.addPage(100, 100).addTextFrame({
      content: 'First paragraph\nSecond paragraph',
      bounds: [10, 10, 50, 90]
    });

    const document = doc.toDocumentModel();
    const storyXml = generateStoryXml(expectDefined(document.stories[0]));

    expect(storyXml).toContain('First paragraph');
    expect(storyXml).toContain('Second paragraph');
    expect(storyXml.match(/<ParagraphStyleRange /g)?.length).toBe(2);
  });

  it('nests character style ranges inside paragraph style ranges', () => {
    const doc = new OpenIDML({ unit: 'mm' });
    doc.addPage(100, 100).addTextFrame({
      content: 'Nested content',
      bounds: [10, 10, 40, 90]
    });

    const storyXml = generateStoryXml(
      expectDefined(doc.toDocumentModel().stories[0])
    );

    expect(storyXml).toMatch(
      /<ParagraphStyleRange[\s\S]*<CharacterStyleRange[\s\S]*<Content>Nested content<\/Content>[\s\S]*<\/CharacterStyleRange>[\s\S]*<\/ParagraphStyleRange>/
    );
  });

  it('serializes inline text ranges within a paragraph using character style ranges', () => {
    const doc = new OpenIDML({ unit: 'mm' });
    doc.addCharacterStyle('Body', {
      fillColor: 'Black'
    });
    doc.addCharacterStyle('Accent', {
      fillColor: 'Black',
      underline: true
    });
    doc.addParagraphStyle('BodyPara', {
      spaceAfter: 4
    });
    doc.addPage(100, 100).addTextFrame({
      bounds: [10, 10, 40, 90],
      characterStyle: 'Body',
      paragraphStyle: 'BodyPara',
      paragraphs: [
        {
          runs: [
            { content: 'Hello ' },
            { content: 'World', characterStyle: 'Accent' }
          ]
        }
      ]
    });

    const snapshot = doc.toSnapshot();
    const document = doc.toDocumentModel();
    const story = expectDefined(document.stories[0]);
    const storyXml = generateStoryXml(story);
    const accentStyle = expectDefined(
      document.characterStyles.find((style) => style.name === 'Accent')
    );
    const bodyStyle = expectDefined(
      document.characterStyles.find((style) => style.name === 'Body')
    );

    expect(story.content).toBe('Hello World');
    expect(storyXml.match(/<CharacterStyleRange /g)?.length).toBe(2);
    expect(storyXml).toContain('Hello ');
    expect(storyXml).toContain('World');
    expect(storyXml).toContain(accentStyle.self);
    expect(storyXml).toContain(bodyStyle.self);
    expect(
      snapshot.pages[0]?.textFrames[0]?.paragraphs?.[0]?.runs[1]?.characterStyle
    ).toBe(accentStyle.self);
  });

  it('serializes inline run overrides beyond named character styles', () => {
    const doc = new OpenIDML({ unit: 'mm' });
    doc.addCharacterStyle('Body', {
      fillColor: 'Black',
      pointSize: 10
    });
    doc.addPage(100, 100).addTextFrame({
      bounds: [10, 10, 40, 90],
      characterStyle: 'Body',
      paragraphs: [
        {
          runs: [
            {
              content: 'Alert',
              fillColor: 'Black',
              pointSize: 14,
              tracking: 25,
              underline: true
            }
          ]
        }
      ]
    });

    const snapshot = doc.toSnapshot();
    const story = expectDefined(doc.toDocumentModel().stories[0]);
    const storyXml = generateStoryXml(story);
    const run = snapshot.pages[0]?.textFrames[0]?.paragraphs?.[0]?.runs[0];

    expect(storyXml).toContain('PointSize="14.00"');
    expect(storyXml).toContain('Tracking="25.00"');
    expect(storyXml).toContain('Underline="true"');
    expect(storyXml).toContain('FillColor="Black"');
    expect(run?.pointSize).toBe(14);
    expect(run?.tracking).toBe(25);
    expect(run?.underline).toBe(true);
    expect(run?.fillColor).toBe('Black');
  });

  it('serializes advanced inline typography overrides for runs', () => {
    const doc = new OpenIDML({ unit: 'mm' });
    doc.addCharacterStyle('Body', {
      fillColor: 'Black',
      pointSize: 10
    });
    doc.addPage(100, 100).addTextFrame({
      bounds: [10, 10, 40, 90],
      characterStyle: 'Body',
      paragraphs: [
        {
          runs: [
            {
              content: 'Caps',
              capitalization: 'allCaps',
              baselineShift: 2.5,
              kerning: 40
            }
          ]
        }
      ]
    });

    const snapshot = doc.toSnapshot();
    const story = expectDefined(doc.toDocumentModel().stories[0]);
    const storyXml = generateStoryXml(story);
    const run = snapshot.pages[0]?.textFrames[0]?.paragraphs?.[0]?.runs[0];

    expect(storyXml).toContain('Capitalization="AllCaps"');
    expect(storyXml).toContain('BaselineShift="2.50"');
    expect(storyXml).toContain('KerningValue="40.00"');
    expect(run?.capitalization).toBe('allCaps');
    expect(run?.baselineShift).toBe(2.5);
    expect(run?.kerning).toBe(40);
  });

  it('embeds image assets and links them from the spread xml', () => {
    const doc = new OpenIDML({ unit: 'mm' });
    const page = doc.addPage(100, 100);
    page.addImageFrame({
      data: new Uint8Array([137, 80, 78, 71]),
      fileName: 'logo.png',
      mimeType: 'image/png',
      bounds: [10, 10, 40, 40]
    });

    const document = doc.toDocumentModel();
    const image = expectDefined(document.embeddedImages[0]);
    const pageModel = expectDefined(document.pages[0]);
    const linksXml = generateLinksXml(document.embeddedImages);
    const spreadXml = generateSpreadXml(pageModel, document);
    const stylesXml = generateStylesXml(document);

    expect(linksXml).toContain(image.assetPath);
    expect(linksXml).toContain('logo.png');
    expect(spreadXml).toContain('GraphicType');
    expect(spreadXml).toContain(image.assetPath);
    expect(stylesXml).toContain('NormalParagraphStyle');
  });

  it('emits rectangle shapes in spread xml', () => {
    const doc = new OpenIDML({ unit: 'mm' });
    doc.addSwatch('BrandBlue', [100, 60, 0, 0]);
    const page = doc.addPage(100, 100);
    page.addRectangle({
      bounds: [10, 10, 40, 60],
      fillColor: 'BrandBlue',
      strokeWeight: 1
    });

    const document = doc.toDocumentModel();
    const spreadXml = generateSpreadXml(
      expectDefined(document.pages[0]),
      document
    );

    expect(spreadXml).toContain('Rectangle');
    expect(spreadXml).toContain('BrandBlue');
    expect(spreadXml).toContain('StrokeWeight');
  });

  it('serializes registered text styles into styles and story xml', () => {
    const doc = new OpenIDML({ unit: 'mm' });
    doc.addCharacterStyle('HeadlineChar', {
      fillColor: 'Black',
      fontFamily: 'Minion Pro',
      pointSize: 24,
      leading: 28,
      tracking: 15,
      underline: true
    });
    doc.addCharacterStyle('HeadlineCharStrong', {
      basedOn: 'HeadlineChar',
      fontStyle: 'Bold'
    });
    doc.addParagraphStyle('HeadlinePara', {
      spaceAfter: 12,
      firstLineIndent: 6,
      justification: 'justify'
    });
    doc.addParagraphStyle('HeadlineParaIndented', {
      basedOn: 'HeadlinePara',
      leftIndent: 12
    });
    doc.addPage(100, 100).addTextFrame({
      content: 'Styled headline',
      bounds: [10, 10, 30, 90],
      characterStyle: 'HeadlineCharStrong',
      paragraphStyle: 'HeadlineParaIndented'
    });

    const document = doc.toDocumentModel();
    const snapshot = doc.toSnapshot();
    const story = expectDefined(document.stories[0]);
    const storyXml = generateStoryXml(story);
    const stylesXml = generateStylesXml(document);
    const characterStyleStrong = expectDefined(
      document.characterStyles.find(
        (style) => style.name === 'HeadlineCharStrong'
      )
    );
    const paragraphStyleIndented = expectDefined(
      document.paragraphStyles.find(
        (style) => style.name === 'HeadlineParaIndented'
      )
    );
    const headlineChar = expectDefined(
      snapshot.characterStyles.find((style) => style.name === 'HeadlineChar')
    );
    const headlinePara = expectDefined(
      snapshot.paragraphStyles.find((style) => style.name === 'HeadlinePara')
    );

    expect(stylesXml).toContain('HeadlineChar');
    expect(stylesXml).toContain('HeadlinePara');
    expect(stylesXml).toContain(characterStyleStrong.self);
    expect(stylesXml).toContain(paragraphStyleIndented.self);
    expect(stylesXml).toContain('BasedOn');
    expect(stylesXml).toContain('Leading="28.00"');
    expect(stylesXml).toContain('Tracking="15.00"');
    expect(stylesXml).toContain('Underline="true"');
    expect(stylesXml).toContain('FirstLineIndent="6.00"');
    expect(stylesXml).toContain('Justification="LeftJustified"');
    expect(headlineChar.leading).toBe(28);
    expect(headlineChar.tracking).toBe(15);
    expect(headlineChar.underline).toBe(true);
    expect(headlinePara.firstLineIndent).toBe(6);
    expect(headlinePara.justification).toBe('justify');
    expect(story.characterStyleSelf).toBe(characterStyleStrong.self);
    expect(story.paragraphStyleSelf).toBe(paragraphStyleIndented.self);
    expect(storyXml).toContain('Styled headline');
  });

  it('applies text style defaults before a content factory adds text frames', async () => {
    const doc = new OpenIDML({ unit: 'mm' });
    doc.addCharacterStyle('BodyChar', {
      fillColor: 'Black'
    });
    doc.addParagraphStyle('BodyPara', {
      spaceAfter: 3
    });
    doc.useFactory(
      createTextStyleDefaultsFactory({
        characterStyle: 'BodyChar',
        paragraphStyle: 'BodyPara'
      })
    );
    doc.useFactory({
      name: 'ContentFactory',
      build({ api }) {
        api.addPage(100, 100).addTextFrame({
          content: 'Factory text',
          bounds: [10, 10, 30, 90]
        });
      }
    });

    await doc.save();
    const document = doc.toDocumentModel();
    const story = expectDefined(document.stories[0]);
    const characterStyle = expectDefined(
      document.characterStyles.find((style) => style.name === 'BodyChar')
    );
    const paragraphStyle = expectDefined(
      document.paragraphStyles.find((style) => style.name === 'BodyPara')
    );

    expect(story.characterStyleSelf).toBe(characterStyle.self);
    expect(story.paragraphStyleSelf).toBe(paragraphStyle.self);
    expect(document.pages[0]?.textFrames[0]?.characterStyle).toBe(
      characterStyle.self
    );
  });

  it('serializes document grids and page guides for playground tooling', () => {
    const doc = new OpenIDML({ unit: 'mm' });
    doc.setDocumentGrid({
      baselineStart: 12,
      baselineDivision: 4,
      horizontalSpacing: 10,
      verticalSpacing: 10,
      showBaselineGrid: true,
      showDocumentGrid: true,
      snapToBaselineGrid: true,
      snapToDocumentGrid: false
    });
    const page = doc.addPage(100, 100);
    page.addGuide({
      orientation: 'vertical',
      position: 20,
      name: 'Left margin',
      visible: true
    });
    page.addGuide({
      orientation: 'horizontal',
      position: 30,
      locked: true,
      visible: false
    });

    const document = doc.toDocumentModel();
    const pageModel = expectDefined(document.pages[0]);
    const preferencesXml = generatePreferencesXml(document);
    const spreadXml = generateSpreadXml(pageModel, document);

    expect(document.grid?.baselineStart).toBeGreaterThan(0);
    expect(document.grid?.baselineDivision).toBeGreaterThan(0);
    expect(pageModel.guides).toHaveLength(2);
    expect(preferencesXml).toContain('GridPreferences');
    expect(preferencesXml).toContain('BaselineGridStart');
    expect(preferencesXml).toContain('DocumentGridHorizontalSpacing');
    expect(spreadXml).toContain('Guides');
    expect(spreadXml).toContain('Left margin');
    expect(spreadXml).toContain('Orientation="vertical"');
    expect(spreadXml).toContain('Orientation="horizontal"');
  });

  it('applies reusable layout defaults for text and shape builders', async () => {
    const doc = new OpenIDML({ unit: 'mm' });
    doc.addSwatch('BrandBlue', [100, 60, 0, 0]);
    doc.useFactory(
      createLayoutDefaultsFactory({
        defaultLayer: 'Content',
        text: {
          fillColor: 'BrandBlue'
        },
        shapes: {
          fillColor: 'BrandBlue',
          strokeColor: 'Black',
          strokeWeight: 0.5
        }
      })
    );
    doc.useFactory({
      name: 'LayoutContentFactory',
      build({ api }) {
        const page = api.addPage(100, 100);
        page.addTextFrame({
          content: 'Default text fill',
          bounds: [10, 10, 20, 80]
        });
        page.addRectangle({
          bounds: [25, 10, 50, 80]
        });
      }
    });

    await doc.save();

    const document = doc.toDocumentModel();
    const page = expectDefined(document.pages[0]);
    const textFrame = expectDefined(page.textFrames[0]);
    const rectangle = expectDefined(page.rectangles[0]);
    const layersXml = generateLayersXml(document.layers);
    const spreadXml = generateSpreadXml(page, document);

    expect(page.textFrames[0]?.layerName).toBe('Content');
    expect(page.rectangles[0]?.layerName).toBe('Content');
    expect(textFrame.fillColor).toBe('BrandBlue');
    expect(rectangle.fillColor).toBe('BrandBlue');
    expect(rectangle.strokeColor).toBe('Black');
    expect(rectangle.strokeWeight).toBe(0.5);
    expect(layersXml).toContain('Content');
    expect(spreadXml).toContain('ItemLayer="');
    expect(spreadXml).toContain('FillColor="BrandBlue"');
    expect(spreadXml).toContain('StrokeColor="Black"');
    expect(spreadXml).toContain('StrokeWeight="0.5000"');
  });

  it('serializes document grid preferences and page guides', () => {
    const doc = new OpenIDML({ unit: 'mm' });
    doc.setDocumentGrid({
      baselineStart: 12,
      baselineDivision: 6,
      horizontalSpacing: 10,
      verticalSpacing: 15,
      showBaselineGrid: true,
      showDocumentGrid: true,
      snapToDocumentGrid: true
    });
    doc.addPage(100, 100).addGuide({
      orientation: 'vertical',
      position: 20,
      name: 'Column 1',
      locked: true
    });

    const document = doc.toDocumentModel();
    const page = expectDefined(document.pages[0]);
    const spreadXml = generateSpreadXml(page, document);
    const preferencesXml = generatePreferencesXml(document);

    expect(spreadXml).toContain('<Guides>');
    expect(spreadXml).toContain('Orientation="vertical"');
    expect(spreadXml).toContain('Name="Column 1"');
    expect(spreadXml).toContain('Locked="true"');
    expect(spreadXml).toContain('Location="56.6929"');
    expect(preferencesXml).toContain('BaselineGridStart="34.0157"');
    expect(preferencesXml).toContain('BaselineGridIncrement="17.0079"');
    expect(preferencesXml).toContain('DocumentGridHorizontalSpacing="28.3465"');
    expect(preferencesXml).toContain('DocumentGridVerticalSpacing="42.5197"');
    expect(preferencesXml).toContain('ShowBaselineGrid="true"');
    expect(preferencesXml).toContain('ShowDocumentGrid="true"');
    expect(preferencesXml).toContain('SnapToDocumentGrid="true"');
  });

  it('lists resources, stories, spreads, and xml support files in designmap.xml', () => {
    const doc = new OpenIDML();
    doc.addLayer('Content');
    const page = doc.addPage(100, 100);
    page.addTextFrame({ content: 'Hello', bounds: [10, 10, 20, 40] });

    const document = doc.toDocumentModel();
    const parts = new PartRegistry();
    parts.register({
      path: 'Resources/Fonts.xml',
      name: 'Fonts',
      kind: 'resource'
    });
    parts.register({
      path: 'Stories/Story_1.xml',
      name: 'Story_1',
      kind: 'story'
    });
    parts.register({
      path: 'Spreads/Spread_1.xml',
      name: 'Spread_1',
      kind: 'spread'
    });
    parts.register({ path: 'XML/Tags.xml', name: 'Tags', kind: 'tag' });
    parts.register({
      path: 'XML/BackingStory.xml',
      name: 'BackingStory',
      kind: 'backing-story'
    });

    const storyXml = generateStoryXml(expectDefined(document.stories[0]));
    const spreadXml = generateSpreadXml(
      expectDefined(document.pages[0]),
      document
    );
    const layersXml = generateLayersXml(document.layers);
    const masterSpreadXml = generateMasterSpreadXml(
      expectDefined(document.masterSpreads[0])
    );
    const designMapXml = generateDesignMapXml(document, parts.list());
    const backingStoryXml = generateBackingStoryXml('u-backing');
    const graphicXml = generateGraphicXml(document.swatches);
    const linksXml = generateLinksXml(document.embeddedImages);
    const stylesXml = generateStylesXml(document);
    const tagsXml = generateTagsXml();

    expect(storyXml).toContain('Hello');
    expect(spreadXml).toContain('ParentStory');
    expect(layersXml).toContain('Content');
    expect(masterSpreadXml).toContain('MasterSpread_1');
    expect(designMapXml).toContain('<Document ');
    expect(designMapXml).not.toContain('<DesignMap');
    expect(designMapXml).toContain('idPkg:Fonts');
    expect(designMapXml).toContain('Resources/Fonts.xml');
    expect(designMapXml).toContain('Stories/Story_1.xml');
    expect(designMapXml).toContain('Spreads/Spread_1.xml');
    expect(designMapXml).toContain('XML/Tags.xml');
    expect(designMapXml).toContain('XML/BackingStory.xml');
    expect(graphicXml).toContain('Color/Paper');
    expect(graphicXml).toContain('Color/Black');
    expect(graphicXml).toContain('Color/Registration');
    expect(linksXml).toContain('<Links');
    expect(backingStoryXml).toContain('<BackingStory');
    expect(tagsXml).toContain('XMLTag');
    expect(stylesXml).toContain('NormalParagraphStyle');
  });

  it('packages the document as an idml-compatible zip structure', async () => {
    const doc = new OpenIDML({ unit: 'mm', bleed: 3 });
    doc.addSwatch('BrandRed', [0, 100, 100, 0]);
    doc.addPage(210, 297).addTextFrame({
      content: 'Cover',
      bounds: [10, 10, 60, 100],
      fillColor: 'BrandRed'
    });
    doc.addPage(210, 297).addImageFrame({
      data: new Uint8Array([1, 2, 3, 4]),
      fileName: 'logo.png',
      mimeType: 'image/png',
      bounds: [20, 20, 80, 80]
    });

    const buffer = await doc.save();
    const zip = await JSZip.loadAsync(buffer);
    const embeddedImage = expectDefined(
      doc.toDocumentModel().embeddedImages[0]
    );

    expect(buffer).toBeInstanceOf(Uint8Array);
    expect(zip.file('mimetype')).toBeTruthy();
    expect(zip.file('designmap.xml')).toBeTruthy();
    expect(zip.file('META-INF/container.xml')).toBeTruthy();
    expect(zip.file('XML/Tags.xml')).toBeTruthy();
    expect(zip.file('XML/BackingStory.xml')).toBeTruthy();
    expect(zip.file('Resources/Links.xml')).toBeTruthy();
    expect(zip.file('Resources/Styles.xml')).toBeTruthy();
    expect(zip.file('MasterSpreads/MasterSpread_1.xml')).toBeTruthy();
    expect(zip.file('Stories/Story_1.xml')).toBeTruthy();
    expect(zip.file('Spreads/Spread_1.xml')).toBeTruthy();
    expect(zip.file(embeddedImage.assetPath)).toBeTruthy();
  });

  it('generates a container.xml that points to designmap.xml', () => {
    const containerXml = generateContainerXml();

    expect(containerXml).toContain('designmap.xml');
    expect(containerXml).toContain(
      'application/vnd.adobe.indesign-idml-package'
    );
    expect(containerXml).toContain(
      'urn:oasis:names:tc:opendocument:xmlns:container'
    );
  });
});
