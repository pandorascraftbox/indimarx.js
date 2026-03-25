import { create } from 'xmlbuilder2';

export function generateBackingStoryXml(self: string): string {
  return create({ version: '1.0', encoding: 'UTF-8', standalone: true })
    .ele('idPkg:BackingStory', {
      'xmlns:idPkg': 'http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging',
      DOMVersion: '17.0'
    })
    .ele('BackingStory', {
      Self: self
    })
    .up()
    .end({ prettyPrint: true });
}
