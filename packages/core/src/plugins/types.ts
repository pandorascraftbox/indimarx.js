import type { DocumentModel } from '../model/entities';
import type { DocumentSnapshot } from '../model/snapshot';
import type { PartRegistry } from '../registry/part-registry';
import type { UidRegistry } from '../registry/uid-registry';
import type { PageBuilder } from '../api/page-builder';
import type { LayerModel } from '../model/entities';
import type {
  CharacterStyleOptions,
  DocumentGridOptions,
  LayoutDefaults,
  ImageFrameOptions,
  ParagraphStyleOptions,
  RectangleOptions,
  TextStyleDefaults
} from '../model/types';

/**
 * Narrow public surface that factories and plugins can use to compose documents.
 */
export interface InDiMarxLike {
  addSwatch(
    name: string,
    color: readonly [number, number, number, number]
  ): this;
  addPage(width: number, height: number): PageBuilder;
  addLayer(
    name: string,
    options?: Partial<Pick<LayerModel, 'visible' | 'locked' | 'printable'>>
  ): this;
  addCharacterStyle(name: string, options?: CharacterStyleOptions): this;
  addParagraphStyle(name: string, options?: ParagraphStyleOptions): this;
  setTextStyleDefaults(defaults: TextStyleDefaults): this;
  clearTextStyleDefaults(): this;
  setDocumentGrid(options: DocumentGridOptions): this;
  setLayoutDefaults(defaults: LayoutDefaults): this;
  clearLayoutDefaults(): this;
  addRectangle(options: RectangleOptions): this;
  addImageFrame(options: ImageFrameOptions): this;
  use(plugin: DocumentPlugin): this;
  useFactory(factory: DocumentFactory): this;
  toSnapshot(): DocumentSnapshot;
  toDocumentModel(): DocumentModel;
}

/**
 * Backward-compatible alias for the previous engine naming.
 */
export type OpenIDMLLike = InDiMarxLike;

/**
 * Context exposed to document factories before serialization starts.
 */
export interface FactoryContext {
  readonly api: InDiMarxLike;
}

/**
 * Context exposed to document plugins for future higher-level factories.
 */
export interface PluginContext {
  readonly api: InDiMarxLike;
  readonly document: DocumentModel;
  readonly snapshot: DocumentSnapshot;
  readonly parts: PartRegistry;
  readonly uids: UidRegistry;
}

/**
 * Document-level plugin hook.
 */
export interface DocumentPlugin {
  readonly name: string;
  apply(context: PluginContext): void | Promise<void>;
}

/**
 * Factory hook that can compose document content through the public API before packaging.
 */
export interface DocumentFactory {
  readonly name: string;
  build(context: FactoryContext): void | Promise<void>;
}

/**
 * Helper to define a named plugin without custom class boilerplate.
 */
export function createDocumentPlugin(plugin: DocumentPlugin): DocumentPlugin {
  return plugin;
}

/**
 * Helper to define a named factory without custom class boilerplate.
 */
export function createDocumentFactory(
  factory: DocumentFactory
): DocumentFactory {
  return factory;
}

/**
 * Composes multiple factories into one reusable factory.
 */
export function composeDocumentFactories(
  ...factories: readonly DocumentFactory[]
): DocumentFactory {
  return {
    name:
      factories.map((factory) => factory.name).join('+') || 'CompositeFactory',
    async build(context: FactoryContext): Promise<void> {
      for (const factory of factories) {
        await factory.build(context);
      }
    }
  };
}

/**
 * Creates a factory that applies reusable text style defaults to a document.
 */
export function createTextStyleDefaultsFactory(
  defaults: TextStyleDefaults
): DocumentFactory {
  return {
    name: 'TextStyleDefaultsFactory',
    build({ api }) {
      api.setTextStyleDefaults(defaults);
    }
  };
}

/**
 * Creates a factory that applies reusable layout defaults to a document.
 */
export function createLayoutDefaultsFactory(
  defaults: LayoutDefaults
): DocumentFactory {
  return {
    name: 'LayoutDefaultsFactory',
    build({ api }) {
      api.setLayoutDefaults(defaults);
    }
  };
}

/**
 * Creates a factory that applies reusable document grid settings.
 */
export function createDocumentGridFactory(
  options: DocumentGridOptions
): DocumentFactory {
  return {
    name: 'DocumentGridFactory',
    build({ api }) {
      api.setDocumentGrid(options);
    }
  };
}
