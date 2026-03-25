import { create } from 'xmlbuilder2';
import type { XMLBuilder } from 'xmlbuilder2/lib/interfaces';
import type { DocumentModel, PageModel } from '../model/entities';

function formatBounds(bounds: readonly number[]): string {
  return bounds.map((value) => Number(value.toFixed(4))).join(' ');
}

function formatPosition(value: number): string {
  return Number(value.toFixed(4)).toString();
}

function resolveLayerId(document: DocumentModel, layerName: string): string {
  return (
    document.layers.find((layer) => layer.name === layerName)?.id ?? layerName
  );
}

function appendRectanglePath(
  parent: XMLBuilder,
  bounds: readonly number[]
): void {
  const top = bounds[0] ?? 0;
  const left = bounds[1] ?? 0;
  const bottom = bounds[2] ?? top;
  const right = bounds[3] ?? left;
  const pathGeometry = parent
    .ele('Properties')
    .ele('PathGeometry')
    .ele('GeometryPathType', { PathOpen: 'false' });
  const points = pathGeometry.ele('PathPointArray');
  const anchors: ReadonlyArray<readonly [number, number]> = [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom]
  ];

  for (const [x, y] of anchors) {
    points
      .ele('PathPointType', {
        Anchor: `${formatPosition(x)} ${formatPosition(y)}`,
        LeftDirection: `${formatPosition(x)} ${formatPosition(y)}`,
        RightDirection: `${formatPosition(x)} ${formatPosition(y)}`
      })
      .up();
  }
}

/**
 * Generates a minimal Spread XML with page geometry and text frames positioned on the spread.
 */
export function generateSpreadXml(
  page: PageModel,
  document: DocumentModel
): string {
  const root = create({ version: '1.0', encoding: 'UTF-8', standalone: true })
    .ele('idPkg:Spread', {
      'xmlns:idPkg': 'http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging',
      DOMVersion: '17.0',
      Self: page.id
    })
    .ele('Spread', {
      Self: page.id,
      BindingLocation: '0',
      AllowPageShuffle: 'true',
      ItemTransform: '1 0 0 1 0 0',
      PageCount: '1',
      ShowMasterItems: 'true'
    });

  root
    .ele('Page', {
      Self: `${page.id}_Page`,
      Name: page.name,
      AppliedMaster: page.appliedMaster,
      GeometricBounds: formatBounds([0, 0, page.height, page.width]),
      ItemTransform: '1 0 0 1 0 0',
      MasterPageTransform: '1 0 0 1 0 0',
      TabOrder: '',
      GridStartingPoint: 'TopOutside',
      UseMasterGrid: 'true'
    })
    .ele('MarginPreference', {
      ColumnCount: '1',
      ColumnGutter: '12',
      Top: '36',
      Bottom: '36',
      Left: '36',
      Right: '36',
      ColumnDirection: 'Horizontal',
      ColumnsPositions: `0 ${Math.max(page.width - 72, 0).toFixed(4)}`
    })
    .up();

  if (page.guides.length > 0) {
    const guides = root.ele('Guides');
    for (const guide of page.guides) {
      guides
        .ele('Guide', {
          Self: guide.self,
          Orientation: guide.orientation,
          Location: formatPosition(guide.position),
          Locked: guide.locked ? 'true' : 'false',
          Visible: guide.visible ? 'true' : 'false',
          ...(guide.name ? { Name: guide.name } : {})
        })
        .up();
    }
    guides.up();
  }

  for (const frame of page.textFrames) {
    const textFrame = root.ele('TextFrame', {
      Self: frame.self,
      ParentStory: frame.storySelf,
      PreviousTextFrame: 'n',
      NextTextFrame: 'n',
      ContentType: 'TextType',
      ItemLayer: resolveLayerId(document, frame.layerName),
      FillColor: frame.fillColor ?? 'None',
      ItemTransform: '1 0 0 1 0 0'
    });
    appendRectanglePath(textFrame, frame.bounds);
    textFrame
      .ele('TextFramePreference', {
        TextColumnFixedWidth: formatPosition(frame.bounds[3] - frame.bounds[1])
      })
      .up();
    textFrame.up();
  }

  for (const rectangle of page.rectangles) {
    const shape = root.ele('Rectangle', {
      Self: rectangle.self,
      ItemLayer: resolveLayerId(document, rectangle.layerName),
      FillColor: rectangle.fillColor ?? 'None',
      StrokeColor: rectangle.strokeColor ?? 'None',
      StrokeWeight:
        typeof rectangle.strokeWeight === 'number'
          ? rectangle.strokeWeight.toFixed(4)
          : '0',
      ItemTransform: '1 0 0 1 0 0'
    });
    appendRectanglePath(shape, rectangle.bounds);
    shape.up();
  }

  for (const frame of page.imageFrames) {
    const imageFrame = root.ele('ImageFrame', {
      Self: frame.self,
      ContentType: 'GraphicType',
      ItemLayer: resolveLayerId(document, frame.layerName),
      ItemTransform: '1 0 0 1 0 0'
    });
    appendRectanglePath(imageFrame, frame.bounds);
    imageFrame
      .ele('Link', {
        Self: frame.imageSelf,
        Name: frame.fileName,
        MimeType: frame.mimeType,
        src: frame.assetPath
      })
      .up()
      .up();
  }

  return root.end({ prettyPrint: true });
}
