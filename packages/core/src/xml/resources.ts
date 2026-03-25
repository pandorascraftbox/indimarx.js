import { create } from 'xmlbuilder2';
import type {
  DocumentModel,
  EmbeddedImageModel,
  SwatchModel
} from '../model/entities';
import type { ParagraphJustification } from '../model/types';

function toInDesignJustification(value: ParagraphJustification): string {
  switch (value) {
    case 'center':
      return 'CenterAlign';
    case 'right':
      return 'RightAlign';
    case 'justify':
      return 'LeftJustified';
    case 'left':
    default:
      return 'LeftAlign';
  }
}

function resolveStyleSelf(
  document: DocumentModel,
  name: string,
  kind: 'character' | 'paragraph'
): string {
  if (kind === 'character') {
    return (
      document.characterStyles.find((style) => style.name === name)?.self ??
      name
    );
  }

  return (
    document.paragraphStyles.find((style) => style.name === name)?.self ?? name
  );
}

export function generateFontsXml(): string {
  return create({ version: '1.0', encoding: 'UTF-8' })
    .ele('idPkg:Fonts', {
      'xmlns:idPkg': 'http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging',
      DOMVersion: '17.0'
    })
    .ele('Fonts')
    .up()
    .end({ prettyPrint: true });
}

export function generateGraphicXml(swatches: readonly SwatchModel[]): string {
  const root = create({ version: '1.0', encoding: 'UTF-8' })
    .ele('idPkg:Graphic', {
      'xmlns:idPkg': 'http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging',
      DOMVersion: '17.0'
    })
    .ele('Graphic');

  root
    .ele('Color', {
      Self: 'Color/Registration',
      Name: 'Registration',
      ColorModel: 'Process',
      Space: 'CMYK',
      ColorValue: '100 100 100 100'
    })
    .up();

  root
    .ele('Color', {
      Self: 'Color/None',
      Name: 'None',
      ColorModel: 'Process',
      Space: 'CMYK',
      ColorValue: '0 0 0 0'
    })
    .up();

  root
    .ele('Color', {
      Self: 'Color/Paper',
      Name: 'Paper',
      ColorModel: 'Process',
      Space: 'CMYK',
      ColorValue: '0 0 0 0'
    })
    .up();

  root
    .ele('Color', {
      Self: 'Color/Black',
      Name: 'Black',
      ColorModel: 'Process',
      Space: 'CMYK',
      ColorValue: '0 0 0 100'
    })
    .up();

  for (const swatch of swatches) {
    root
      .ele('Color', {
        Self: swatch.id,
        Name: swatch.name,
        ColorModel: 'Process',
        Space: 'CMYK',
        ColorValue: swatch.cmyk.join(' ')
      })
      .up();
  }

  return root.end({ prettyPrint: true });
}

export function generateStylesXml(document: DocumentModel): string {
  const root = create({ version: '1.0', encoding: 'UTF-8' })
    .ele('idPkg:Styles', {
      'xmlns:idPkg': 'http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging',
      DOMVersion: '17.0'
    })
    .ele('Styles');

  const characterGroup = root.ele('RootCharacterStyleGroup', {
    Self: 'CharacterStyleGroup/$ID/[No character style group]'
  });
  characterGroup
    .ele('CharacterStyle', {
      Self: 'CharacterStyle/$ID/[No character style]',
      Name: '[No character style]'
    })
    .up();
  for (const style of orderStyles(document.characterStyles, 'character')) {
    characterGroup
      .ele('CharacterStyle', {
        Self: style.self,
        Name: style.name,
        ...(style.basedOn
          ? { BasedOn: resolveStyleSelf(document, style.basedOn, 'character') }
          : {}),
        ...(style.fillColor ? { FillColor: style.fillColor } : {}),
        ...(style.fontFamily ? { AppliedFont: style.fontFamily } : {}),
        ...(style.fontStyle ? { FontStyle: style.fontStyle } : {}),
        ...(typeof style.pointSize === 'number'
          ? { PointSize: style.pointSize.toFixed(2) }
          : {}),
        ...(typeof style.leading === 'number'
          ? { Leading: style.leading.toFixed(2) }
          : {}),
        ...(typeof style.tracking === 'number'
          ? { Tracking: style.tracking.toFixed(2) }
          : {}),
        ...(typeof style.underline === 'boolean'
          ? { Underline: style.underline ? 'true' : 'false' }
          : {})
      })
      .up();
  }
  characterGroup.up();

  const paragraphGroup = root.ele('RootParagraphStyleGroup', {
    Self: 'ParagraphStyleGroup/$ID/[No paragraph style group]'
  });
  paragraphGroup
    .ele('ParagraphStyle', {
      Self: 'ParagraphStyle/$ID/NormalParagraphStyle',
      Name: '$ID/NormalParagraphStyle'
    })
    .up();
  for (const style of orderStyles(document.paragraphStyles, 'paragraph')) {
    paragraphGroup
      .ele('ParagraphStyle', {
        Self: style.self,
        Name: style.name,
        ...(style.basedOn
          ? { BasedOn: resolveStyleSelf(document, style.basedOn, 'paragraph') }
          : {}),
        ...(style.fillColor ? { FillColor: style.fillColor } : {}),
        ...(typeof style.firstLineIndent === 'number'
          ? { FirstLineIndent: style.firstLineIndent.toFixed(2) }
          : {}),
        ...(style.justification
          ? { Justification: toInDesignJustification(style.justification) }
          : {}),
        ...(typeof style.leftIndent === 'number'
          ? { LeftIndent: style.leftIndent.toFixed(2) }
          : {}),
        ...(typeof style.rightIndent === 'number'
          ? { RightIndent: style.rightIndent.toFixed(2) }
          : {}),
        ...(typeof style.spaceBefore === 'number'
          ? { SpaceBefore: style.spaceBefore.toFixed(2) }
          : {}),
        ...(typeof style.spaceAfter === 'number'
          ? { SpaceAfter: style.spaceAfter.toFixed(2) }
          : {})
      })
      .up();
  }

  return root.end({ prettyPrint: true });
}

function orderStyles<
  T extends { readonly name: string; readonly basedOn?: string }
>(styles: readonly T[], kind: 'character' | 'paragraph'): readonly T[] {
  const byName = new Map(styles.map((style) => [style.name, style]));
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: T[] = [];

  const visit = (style: T): void => {
    if (visited.has(style.name)) {
      return;
    }
    if (visiting.has(style.name)) {
      throw new Error(
        `Cyclic ${kind} style hierarchy detected at "${style.name}".`
      );
    }

    visiting.add(style.name);
    if (style.basedOn) {
      const parent = byName.get(style.basedOn);
      if (parent) {
        visit(parent);
      }
    }
    visiting.delete(style.name);
    visited.add(style.name);
    ordered.push(style);
  };

  for (const style of styles) {
    visit(style);
  }

  return ordered;
}

export function generatePreferencesXml(document: DocumentModel): string {
  const grid = document.grid;
  const root = create({ version: '1.0', encoding: 'UTF-8' });
  const preferencesPackage = root.ele('idPkg:Preferences', {
    'xmlns:idPkg': 'http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging',
    DOMVersion: '17.0'
  });
  preferencesPackage
    .ele('Preferences', {
      FacingPages: document.facingPages ? 'true' : 'false',
      DocumentBleedTopOffset: document.bleed.toFixed(4),
      DocumentBleedBottomOffset: document.bleed.toFixed(4),
      DocumentBleedInsideOrLeftOffset: document.bleed.toFixed(4),
      DocumentBleedOutsideOrRightOffset: document.bleed.toFixed(4)
    })
    .up();

  if (grid) {
    const gridPreferences = preferencesPackage.ele('GridPreferences', {
      ...(typeof grid.baselineStart === 'number'
        ? { BaselineGridStart: grid.baselineStart.toFixed(4) }
        : {}),
      ...(typeof grid.baselineDivision === 'number'
        ? { BaselineGridIncrement: grid.baselineDivision.toFixed(4) }
        : {}),
      ...(typeof grid.horizontalSpacing === 'number'
        ? { DocumentGridHorizontalSpacing: grid.horizontalSpacing.toFixed(4) }
        : {}),
      ...(typeof grid.verticalSpacing === 'number'
        ? { DocumentGridVerticalSpacing: grid.verticalSpacing.toFixed(4) }
        : {}),
      ...(typeof grid.showBaselineGrid === 'boolean'
        ? { ShowBaselineGrid: grid.showBaselineGrid ? 'true' : 'false' }
        : {}),
      ...(typeof grid.showDocumentGrid === 'boolean'
        ? { ShowDocumentGrid: grid.showDocumentGrid ? 'true' : 'false' }
        : {}),
      ...(typeof grid.snapToBaselineGrid === 'boolean'
        ? { SnapToBaselineGrid: grid.snapToBaselineGrid ? 'true' : 'false' }
        : {}),
      ...(typeof grid.snapToDocumentGrid === 'boolean'
        ? { SnapToDocumentGrid: grid.snapToDocumentGrid ? 'true' : 'false' }
        : {})
    });
    gridPreferences.up();
  }

  return root.end({ prettyPrint: true });
}

/**
 * Generates a lightweight link table for embedded assets.
 */
export function generateLinksXml(
  images: readonly EmbeddedImageModel[]
): string {
  const root = create({ version: '1.0', encoding: 'UTF-8' })
    .ele('idPkg:Links', {
      'xmlns:idPkg': 'http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging',
      DOMVersion: '17.0'
    })
    .ele('Links');

  for (const image of images) {
    root
      .ele('Link', {
        Self: image.self,
        Name: image.fileName,
        MimeType: image.mimeType,
        src: image.assetPath
      })
      .up();
  }

  return root.end({ prettyPrint: true });
}
