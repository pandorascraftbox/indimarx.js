import { create } from 'xmlbuilder2';

export function generateTagsXml(): string {
  return create({ version: '1.0', encoding: 'UTF-8', standalone: true })
    .ele('idPkg:Tags', {
      'xmlns:idPkg': 'http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging',
      DOMVersion: '17.0'
    })
    .ele('Tags')
    .ele('XMLTag', {
      Self: 'XMLTag/$ID/Root',
      Name: 'Root'
    })
    .up()
    .up()
    .end({ prettyPrint: true });
}
