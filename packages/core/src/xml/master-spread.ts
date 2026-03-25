import { create } from 'xmlbuilder2';
import type { MasterSpreadModel } from '../model/entities';

function formatBounds(bounds: readonly number[]): string {
  return bounds.map((value) => Number(value.toFixed(4))).join(' ');
}

/**
 * Generates a minimal master spread package file.
 */
export function generateMasterSpreadXml(
  masterSpread: MasterSpreadModel
): string {
  const pageId = `${masterSpread.self}_Page_1`;
  return create({ version: '1.0', encoding: 'UTF-8', standalone: true })
    .ele('idPkg:MasterSpread', {
      'xmlns:idPkg': 'http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging',
      DOMVersion: '17.0',
      Self: masterSpread.self
    })
    .ele('MasterSpread', {
      Self: masterSpread.self,
      Name: masterSpread.name,
      NamePrefix: masterSpread.namePrefix,
      BaseName: masterSpread.baseName,
      PageCount: String(masterSpread.pageCount),
      AllowPageShuffle: masterSpread.allowPageShuffle ? 'true' : 'false',
      ItemTransform: '1 0 0 1 0 0'
    })
    .ele('Page', {
      Self: pageId,
      Name: `${masterSpread.namePrefix}`,
      AppliedMaster: 'n',
      GeometricBounds: formatBounds([
        0,
        0,
        masterSpread.height,
        masterSpread.width
      ]),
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
      ColumnsPositions: `0 ${Math.max(masterSpread.width - 72, 0).toFixed(4)}`
    })
    .up()
    .up()
    .up()
    .end({ prettyPrint: true });
}
