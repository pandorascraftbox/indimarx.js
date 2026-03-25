import type { DocumentModel } from '../model/entities';
import type { PartDefinition } from '../registry/part-registry';
import { xmlDeclaration } from './shared';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/**
 * Generates the package design map from the central part registry.
 */
export function generateDesignMapXml(
  document: DocumentModel,
  parts: readonly PartDefinition[]
): string {
  const declaration = xmlDeclaration();
  const storyList = document.stories.map((story) => story.self).join(' ');
  const activeLayer = document.layers[0]?.id;
  const byPath = new Map(parts.map((part) => [part.path, part]));
  const orderedFileRefs: string[] = [];

  const pushRef = (elementName: string, path: string): void => {
    const part = byPath.get(path);
    if (part) {
      orderedFileRefs.push(
        `  <idPkg:${elementName} src="${escapeXml(part.path)}"/>`
      );
    }
  };

  pushRef('Graphic', 'Resources/Graphic.xml');
  pushRef('Fonts', 'Resources/Fonts.xml');
  pushRef('Styles', 'Resources/Styles.xml');
  pushRef('Preferences', 'Resources/Preferences.xml');
  pushRef('Tags', 'XML/Tags.xml');

  const layerXml = document.layers.map((layer) =>
    [
      `  <Layer Self="${escapeXml(layer.id)}" Name="${escapeXml(layer.name)}" Visible="${layer.visible ? 'true' : 'false'}" Locked="${layer.locked ? 'true' : 'false'}" IgnoreWrap="false" ShowGuides="true" LockGuides="false" UI="true" Expendable="true" Printable="${layer.printable ? 'true' : 'false'}">`,
      '    <Properties>',
      '      <LayerColor type="enumeration">LightBlue</LayerColor>',
      '    </Properties>',
      '  </Layer>'
    ].join('\n')
  );

  for (const part of parts) {
    if (part.kind === 'master-spread') {
      orderedFileRefs.push(
        `  <idPkg:MasterSpread src="${escapeXml(part.path)}"/>`
      );
    }
  }
  for (const part of parts) {
    if (part.kind === 'spread') {
      orderedFileRefs.push(`  <idPkg:Spread src="${escapeXml(part.path)}"/>`);
    }
  }
  pushRef('BackingStory', 'XML/BackingStory.xml');
  for (const part of parts) {
    if (part.kind === 'story') {
      orderedFileRefs.push(`  <idPkg:Story src="${escapeXml(part.path)}"/>`);
    }
  }

  return [
    `<?xml version="${declaration.version}" encoding="${declaration.encoding}" standalone="yes"?>`,
    '<?aid style="50" type="document" readerVersion="6.0" featureSet="257" product="17.0(0)" ?>',
    `<Document xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="17.0" Self="${escapeXml(document.id)}"${storyList ? ` StoryList="${escapeXml(storyList)}"` : ''} ZeroPoint="0 0"${activeLayer ? ` ActiveLayer="${escapeXml(activeLayer)}"` : ''} CMYKProfile="U.S. Web Coated (SWOP) v2" RGBProfile="sRGB IEC61966-2.1" SolidColorIntent="UseColorSettings" AfterBlendingIntent="UseColorSettings" DefaultImageIntent="UseColorSettings" RGBPolicy="PreserveEmbeddedProfiles" CMYKPolicy="CombinationOfPreserveAndSafeCmyk" AccurateLABSpots="false">`,
    ...orderedFileRefs,
    ...layerXml,
    '</Document>'
  ].join('\n');
}
