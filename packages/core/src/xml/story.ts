import type {
  StoryModel,
  StoryParagraphModel,
  StoryRunModel
} from '../model/entities';
import type { Capitalization } from '../model/types';
import { xmlDeclaration } from './shared';

function toInDesignCapitalization(value: Capitalization): string {
  switch (value) {
    case 'allCaps':
      return 'AllCaps';
    case 'smallCaps':
      return 'SmallCaps';
    case 'normal':
    default:
      return 'Normal';
  }
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function renderAttributes(
  attributes: Record<string, string | undefined>
): string {
  return Object.entries(attributes)
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
    .map(([key, value]) => ` ${key}="${escapeXml(value)}"`)
    .join('');
}

function renderRun(
  run: StoryRunModel,
  appliedCharacterStyle: string,
  indent: string
): string {
  return [
    `${indent}<CharacterStyleRange${renderAttributes({
      AppliedCharacterStyle: run.characterStyleSelf ?? appliedCharacterStyle,
      FillColor: run.fillColor,
      AppliedFont: run.fontFamily,
      FontStyle: run.fontStyle,
      PointSize:
        typeof run.pointSize === 'number'
          ? run.pointSize.toFixed(2)
          : undefined,
      Leading:
        typeof run.leading === 'number' ? run.leading.toFixed(2) : undefined,
      Tracking:
        typeof run.tracking === 'number' ? run.tracking.toFixed(2) : undefined,
      KerningValue:
        typeof run.kerning === 'number' ? run.kerning.toFixed(2) : undefined,
      BaselineShift:
        typeof run.baselineShift === 'number'
          ? run.baselineShift.toFixed(2)
          : undefined,
      Capitalization: run.capitalization
        ? toInDesignCapitalization(run.capitalization)
        : undefined,
      Underline:
        typeof run.underline === 'boolean'
          ? run.underline
            ? 'true'
            : 'false'
          : undefined
    })}>`,
    `${indent}  <Content>${escapeXml(run.content)}</Content>`,
    `${indent}</CharacterStyleRange>`
  ].join('\n');
}

function renderParagraph(
  paragraph: StoryParagraphModel,
  appliedParagraphStyle: string,
  appliedCharacterStyle: string,
  indent: string
): string {
  const runs = paragraph.runs
    .map((run) => renderRun(run, appliedCharacterStyle, `${indent}  `))
    .join('\n');
  return [
    `${indent}<ParagraphStyleRange${renderAttributes({
      AppliedParagraphStyle:
        paragraph.paragraphStyleSelf ?? appliedParagraphStyle
    })}>`,
    runs,
    `${indent}</ParagraphStyleRange>`
  ].join('\n');
}

/**
 * Generates a minimal Story XML file with nested paragraph and character ranges.
 */
export function generateStoryXml(story: StoryModel): string {
  const declaration = xmlDeclaration();
  const appliedCharacterStyle =
    story.characterStyleSelf ?? 'CharacterStyle/$ID/[No character style]';
  const appliedParagraphStyle =
    story.paragraphStyleSelf ?? 'ParagraphStyle/$ID/NormalParagraphStyle';
  const paragraphs: readonly StoryParagraphModel[] =
    story.paragraphs ??
    story.content.split(/\r\n|\r|\n/).map((paragraph) => ({
      content: paragraph,
      runs: [{ content: paragraph }]
    }));

  const paragraphXml = paragraphs
    .map((paragraph) =>
      renderParagraph(
        paragraph,
        appliedParagraphStyle,
        appliedCharacterStyle,
        '    '
      )
    )
    .join('\n');

  return [
    `<?xml version="${declaration.version}" encoding="${declaration.encoding}" standalone="yes"?>`,
    `<idPkg:Story xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="17.0" Self="${escapeXml(
      story.self
    )}">`,
    `  <Story Self="${escapeXml(story.self)}" AppliedTOCStyle="n" TrackChanges="false" StoryTitle="$ID/" AppliedNamedGrid="n">`,
    '    <StoryPreference OpticalMarginAlignment="false" OpticalMarginSize="12" FrameType="TextFrameType" StoryOrientation="Horizontal" StoryDirection="LeftToRightDirection"/>',
    paragraphXml,
    '  </Story>',
    '</idPkg:Story>'
  ].join('\n');
}
