export { InDiMarx, InDiMarx as OpenIDML } from './api/open-idml';
export type { PageBuilder } from './api/page-builder';
export { renderDocumentSnapshotToSvg } from './render/svg';
export {
  composeDocumentFactories,
  createDocumentFactory,
  createDocumentPlugin,
  createDocumentGridFactory,
  createLayoutDefaultsFactory,
  createTextStyleDefaultsFactory
} from './plugins/types';
export type {
  DocumentFactory,
  DocumentPlugin,
  FactoryContext,
  InDiMarxLike,
  OpenIDMLLike,
  PluginContext
} from './plugins/types';
export type { SnapshotSvgRenderOptions } from './render/svg';
export type {
  CMYKColor,
  BinarySource,
  Capitalization,
  CharacterStyleOptions,
  DocumentGridOptions,
  FillColor,
  GeometricBounds,
  IDMLConfig,
  ImageFrameOptions,
  LayoutDefaults,
  GuideOptions,
  GuideOrientation,
  ParagraphJustification,
  Point,
  ParagraphStyleOptions,
  RectangleOptions,
  Rect,
  TextStyleDefaults,
  StrokeWeight,
  TextFrameOptions,
  Unit
} from './model/types';
export type {
  DocumentSnapshot,
  DocumentGridSnapshot,
  CharacterStyleSnapshot,
  EmbeddedImageSnapshot,
  GuideSnapshot,
  ImageFrameSnapshot,
  ParagraphStyleSnapshot,
  TextParagraphSnapshot,
  RectangleSnapshot,
  PageSnapshot,
  TextRunSnapshot,
  TextFrameSnapshot
} from './model/snapshot';
