import { create } from 'xmlbuilder2';

/**
 * Generates the minimal OPF-like container metadata required by IDML ZIP packages.
 */
export function generateContainerXml(): string {
  return create({ version: '1.0', encoding: 'UTF-8' })
    .ele('container', {
      xmlns: 'urn:oasis:names:tc:opendocument:xmlns:container',
      version: '1.0'
    })
    .ele('rootfiles')
    .ele('rootfile', {
      'full-path': 'designmap.xml',
      'media-type': 'application/vnd.adobe.indesign-idml-package'
    })
    .up()
    .up()
    .end({ prettyPrint: true });
}
