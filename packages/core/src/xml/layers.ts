import { create } from 'xmlbuilder2';
import type { LayerModel } from '../model/entities';

/**
 * Generates the resource file that declares document layers.
 */
export function generateLayersXml(layers: readonly LayerModel[]): string {
  const root = create({ version: '1.0', encoding: 'UTF-8' })
    .ele('idPkg:Layers', {
      'xmlns:idPkg': 'http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging',
      DOMVersion: '17.0'
    })
    .ele('Layers');

  for (const layer of layers) {
    root
      .ele('Layer', {
        Self: layer.id,
        Name: layer.name,
        Visible: layer.visible ? 'true' : 'false',
        Locked: layer.locked ? 'true' : 'false',
        Printable: layer.printable ? 'true' : 'false'
      })
      .up();
  }

  return root.up().end({ prettyPrint: true });
}
