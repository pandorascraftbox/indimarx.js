import JSZip from 'jszip';
import { PageBuilderImpl } from './page-builder-impl';
import type { PageBuilder } from './page-builder';
import type {
  CharacterStyleModel,
  DocumentGridModel,
  DocumentModel,
  EmbeddedImageModel,
  LayerModel,
  MasterSpreadModel,
  ParagraphStyleModel,
  StoryModel,
  SwatchModel
} from '../model/entities';
import type { DocumentSnapshot } from '../model/snapshot';
import type {
  CharacterStyleOptions,
  DocumentGridOptions,
  IDMLConfig,
  LayoutDefaults,
  ImageFrameOptions,
  ParagraphStyleOptions,
  RectangleOptions,
  TextStyleDefaults
} from '../model/types';
import { normalizeCmyk, resolveNamedFillColor } from '../model/validation';
import type {
  DocumentFactory,
  DocumentPlugin,
  FactoryContext,
  InDiMarxLike,
  PluginContext
} from '../plugins/types';
import { PartRegistry } from '../registry/part-registry';
import { UidRegistry } from '../registry/uid-registry';
import { generateDesignMapXml } from '../xml/designmap';
import { generateContainerXml } from '../xml/container';
import { generateMasterSpreadXml } from '../xml/master-spread';
import {
  generateLinksXml,
  generatePreferencesXml,
  generateFontsXml,
  generateGraphicXml,
  generateStylesXml
} from '../xml/resources';
import { generateBackingStoryXml } from '../xml/backing-story';
import { generateSpreadXml } from '../xml/spread';
import { generateStoryXml } from '../xml/story';
import { generateTagsXml } from '../xml/tags';
import { toInternalUnits } from '../units/measurement';

const IDML_MIMETYPE = 'application/vnd.adobe.indesign-idml-package';

/**
 * Main entry point for creating an IDML package through a fluent API.
 */
export class InDiMarx implements InDiMarxLike {
  private readonly config: NormalizedIDMLConfig;
  private readonly uidRegistry = new UidRegistry();
  private readonly pages: PageBuilderImpl[] = [];
  private readonly stories: StoryModel[] = [];
  private readonly swatches: SwatchModel[] = [];
  private readonly characterStyles: CharacterStyleModel[] = [];
  private readonly paragraphStyles: ParagraphStyleModel[] = [];
  private readonly embeddedImages: EmbeddedImageModel[] = [];
  private readonly layers = new Map<string, LayerModel>();
  private readonly masterSpreads: MasterSpreadModel[] = [];
  private grid?: DocumentGridModel;
  private layoutDefaults: LayoutDefaults = {};
  private textStyleDefaults: TextStyleDefaults = {};
  private readonly plugins: DocumentPlugin[] = [];
  private readonly factories: DocumentFactory[] = [];
  private readonly documentId: string;

  constructor(config: IDMLConfig = {}) {
    const normalizedConfig: NormalizedIDMLConfig = {
      unit: config.unit ?? 'mm',
      bleed: config.bleed ?? 0,
      facingPages: config.facingPages ?? false
    };
    if (config.defaultPageSize) {
      normalizedConfig.defaultPageSize = config.defaultPageSize;
    }
    if (config.documentName) {
      normalizedConfig.documentName = config.documentName;
    }
    this.config = normalizedConfig;
    this.documentId = this.uidRegistry.next('Document');
    this.ensureLayer('Default');
    this.characterStyles.push({
      id: this.uidRegistry.next('CharacterStyle'),
      self: 'CharacterStyle/$ID/[No character style]',
      name: '[No character style]'
    });
    this.paragraphStyles.push({
      id: this.uidRegistry.next('ParagraphStyle'),
      self: 'ParagraphStyle/$ID/NormalParagraphStyle',
      name: 'NormalParagraphStyle'
    });
  }

  /**
   * Registers a CMYK swatch for later use in frames and styles.
   */
  addSwatch(
    name: string,
    color: readonly [number, number, number, number]
  ): this;
  addSwatch(name: string, color: SwatchColor): this;
  addSwatch(name: string, color: SwatchColor): this {
    const cmyk = normalizeCmyk(color);
    const existing = this.swatches.find((swatch) => swatch.name === name);
    if (existing) {
      throw new Error(`A swatch named "${name}" already exists.`);
    }

    this.swatches.push({
      id: this.uidRegistry.next('Swatch'),
      name,
      cmyk
    });
    return this;
  }

  /**
   * Adds a page and returns a builder for placing content on it.
   */
  addPage(width: number, height: number): PageBuilder {
    const pageWidth = toInternalUnits(width, this.config.unit);
    const pageHeight = toInternalUnits(height, this.config.unit);
    if (this.masterSpreads.length === 0) {
      this.masterSpreads.push(
        this.createDefaultMasterSpread(pageWidth, pageHeight)
      );
    }

    const layoutDefaults = this.layoutDefaults;
    const page = new PageBuilderImpl(
      {
        id: this.uidRegistry.next('Page'),
        name: `Page ${this.pages.length + 1}`,
        width: pageWidth,
        height: pageHeight,
        unit: 'pt',
        guides: [],
        textFrames: [],
        rectangles: [],
        imageFrames: [],
        appliedMaster: this.masterSpreads[0]?.self ?? 'n'
      },
      {
        defaultLayer: layoutDefaults.defaultLayer ?? 'Default',
        documentUnit: this.config.unit,
        uidRegistry: this.uidRegistry,
        registerStory: (story) => {
          this.stories.push(story);
        },
        registerImage: (image) => {
          this.embeddedImages.push(image);
        },
        registerLayer: (layerName) => {
          this.ensureLayer(layerName);
        },
        getLayoutDefaults: () => {
          return this.layoutDefaults;
        },
        resolveCharacterStyle: (styleName) => {
          return this.resolveCharacterStyleSelf(styleName);
        },
        resolveParagraphStyle: (styleName) => {
          return this.resolveParagraphStyleSelf(styleName);
        },
        getTextStyleDefaults: () => {
          return this.textStyleDefaults;
        }
      }
    );
    this.pages.push(page);
    return page;
  }

  /**
   * Adds or confirms a named document layer.
   */
  addLayer(
    name: string,
    options: Partial<Pick<LayerModel, 'visible' | 'locked' | 'printable'>> = {}
  ): this {
    this.ensureLayer(name, options);
    return this;
  }

  /**
   * Registers a reusable character style.
   */
  addCharacterStyle(name: string, options: CharacterStyleOptions = {}): this {
    this.ensureCharacterStyle(name, options);
    return this;
  }

  /**
   * Registers a reusable paragraph style.
   */
  addParagraphStyle(name: string, options: ParagraphStyleOptions = {}): this {
    this.ensureParagraphStyle(name, options);
    return this;
  }

  /**
   * Applies document-wide defaults for future text frames.
   */
  setTextStyleDefaults(defaults: TextStyleDefaults): this {
    this.textStyleDefaults = { ...defaults };
    return this;
  }

  /**
   * Clears any document-wide text style defaults.
   */
  clearTextStyleDefaults(): this {
    this.textStyleDefaults = {};
    return this;
  }

  /**
   * Applies document-wide grid settings for serialization and future editor tooling.
   */
  setDocumentGrid(options: DocumentGridOptions): this {
    this.grid = {
      id: this.uidRegistry.next('Grid'),
      self: this.uidRegistry.next('u'),
      ...(typeof options.baselineStart === 'number'
        ? {
            baselineStart: toInternalUnits(
              options.baselineStart,
              this.config.unit
            )
          }
        : {}),
      ...(typeof options.baselineDivision === 'number'
        ? {
            baselineDivision: toInternalUnits(
              options.baselineDivision,
              this.config.unit
            )
          }
        : {}),
      ...(typeof options.horizontalSpacing === 'number'
        ? {
            horizontalSpacing: toInternalUnits(
              options.horizontalSpacing,
              this.config.unit
            )
          }
        : {}),
      ...(typeof options.verticalSpacing === 'number'
        ? {
            verticalSpacing: toInternalUnits(
              options.verticalSpacing,
              this.config.unit
            )
          }
        : {}),
      ...(typeof options.showBaselineGrid === 'boolean'
        ? { showBaselineGrid: options.showBaselineGrid }
        : {}),
      ...(typeof options.showDocumentGrid === 'boolean'
        ? { showDocumentGrid: options.showDocumentGrid }
        : {}),
      ...(typeof options.snapToBaselineGrid === 'boolean'
        ? { snapToBaselineGrid: options.snapToBaselineGrid }
        : {}),
      ...(typeof options.snapToDocumentGrid === 'boolean'
        ? { snapToDocumentGrid: options.snapToDocumentGrid }
        : {})
    };
    return this;
  }

  /**
   * Applies document-wide defaults for future layout builders.
   */
  setLayoutDefaults(defaults: LayoutDefaults): this {
    this.layoutDefaults = {
      ...(defaults.defaultLayer ? { defaultLayer: defaults.defaultLayer } : {}),
      ...(defaults.text ? { text: { ...defaults.text } } : {}),
      ...(defaults.shapes ? { shapes: { ...defaults.shapes } } : {})
    };
    return this;
  }

  /**
   * Clears any document-wide layout defaults.
   */
  clearLayoutDefaults(): this {
    this.layoutDefaults = {};
    return this;
  }

  /**
   * Adds an image frame to the first page matching the current document state.
   */
  addImageFrame(options: ImageFrameOptions): this {
    if (this.pages.length === 0) {
      throw new Error('Add a page before adding an image frame.');
    }

    this.pages[this.pages.length - 1]?.addImageFrame(options);
    return this;
  }

  /**
   * Adds a rectangle to the most recently added page.
   */
  addRectangle(options: RectangleOptions): this {
    if (this.pages.length === 0) {
      throw new Error('Add a page before adding a rectangle.');
    }

    this.pages[this.pages.length - 1]?.addRectangle(options);
    return this;
  }

  /**
   * Registers a document plugin for future extension workflows.
   */
  use(plugin: DocumentPlugin): this {
    this.plugins.push(plugin);
    return this;
  }

  /**
   * Registers a document factory that can compose content through the public API before serialization.
   */
  useFactory(factory: DocumentFactory): this {
    this.factories.push(factory);
    return this;
  }

  /**
   * Produces a lightweight, UI-friendly snapshot of the current document.
   */
  toSnapshot(): DocumentSnapshot {
    return {
      id: this.documentId,
      unit: 'pt',
      bleed: toInternalUnits(this.config.bleed, this.config.unit),
      pages: this.pages.map((page) => page.toSnapshot(this.stories)),
      swatches: this.swatches.map((swatch) => ({
        id: swatch.id,
        name: swatch.name,
        cmyk: swatch.cmyk
      })),
      characterStyles: this.characterStyles.map((style) => ({
        id: style.id,
        self: style.self,
        name: style.name,
        ...(style.basedOn ? { basedOn: style.basedOn } : {}),
        ...(style.fillColor ? { fillColor: style.fillColor } : {}),
        ...(style.fontFamily ? { fontFamily: style.fontFamily } : {}),
        ...(style.fontStyle ? { fontStyle: style.fontStyle } : {}),
        ...(typeof style.pointSize === 'number'
          ? { pointSize: style.pointSize }
          : {}),
        ...(typeof style.leading === 'number'
          ? { leading: style.leading }
          : {}),
        ...(typeof style.tracking === 'number'
          ? { tracking: style.tracking }
          : {}),
        ...(typeof style.underline === 'boolean'
          ? { underline: style.underline }
          : {})
      })),
      paragraphStyles: this.paragraphStyles.map((style) => ({
        id: style.id,
        self: style.self,
        name: style.name,
        ...(style.basedOn ? { basedOn: style.basedOn } : {}),
        ...(style.fillColor ? { fillColor: style.fillColor } : {}),
        ...(typeof style.firstLineIndent === 'number'
          ? { firstLineIndent: style.firstLineIndent }
          : {}),
        ...(style.justification ? { justification: style.justification } : {}),
        ...(typeof style.leftIndent === 'number'
          ? { leftIndent: style.leftIndent }
          : {}),
        ...(typeof style.rightIndent === 'number'
          ? { rightIndent: style.rightIndent }
          : {}),
        ...(typeof style.spaceBefore === 'number'
          ? { spaceBefore: style.spaceBefore }
          : {}),
        ...(typeof style.spaceAfter === 'number'
          ? { spaceAfter: style.spaceAfter }
          : {})
      })),
      embeddedImages: this.embeddedImages.map((image) => ({
        id: image.id,
        self: image.self,
        fileName: image.fileName,
        mimeType: image.mimeType,
        assetPath: image.assetPath,
        data: image.data
      })),
      layers: [...this.layers.values()],
      ...(this.grid ? { grid: { ...this.grid } } : {})
    };
  }

  /**
   * Serializes the logical document into a ZIP-packaged IDML buffer.
   */
  async save(): Promise<Uint8Array> {
    for (const factory of this.factories) {
      const context: FactoryContext = {
        api: this
      };
      await factory.build(context);
    }

    const parts = new PartRegistry();
    const document = this.toDocumentModel();
    const snapshot = this.toSnapshot();

    for (const plugin of this.plugins) {
      const context: PluginContext = {
        api: this,
        document,
        snapshot,
        parts,
        uids: this.uidRegistry
      };
      await plugin.apply(context);
    }

    const zip = new JSZip();
    zip.file('mimetype', IDML_MIMETYPE, { compression: 'STORE' });

    const resourceFiles = [
      { path: 'Resources/Fonts.xml', name: 'Fonts', xml: generateFontsXml() },
      {
        path: 'Resources/Graphic.xml',
        name: 'Graphic',
        xml: generateGraphicXml(document.swatches)
      },
      {
        path: 'Resources/Styles.xml',
        name: 'Styles',
        xml: generateStylesXml(document)
      },
      {
        path: 'Resources/Preferences.xml',
        name: 'Preferences',
        xml: generatePreferencesXml(document)
      }
    ] as const;

    for (const resource of resourceFiles) {
      parts.register({
        path: resource.path,
        name: resource.name,
        kind: 'resource'
      });
      zip.file(resource.path, resource.xml);
    }

    if (document.embeddedImages.length > 0) {
      parts.register({
        path: 'Resources/Links.xml',
        name: 'Links',
        kind: 'resource'
      });
      zip.file(
        'Resources/Links.xml',
        generateLinksXml(document.embeddedImages)
      );
    }

    parts.register({ path: 'XML/Tags.xml', name: 'Tags', kind: 'tag' });
    zip.file('XML/Tags.xml', generateTagsXml());

    parts.register({
      path: 'XML/BackingStory.xml',
      name: 'BackingStory',
      kind: 'backing-story'
    });
    zip.file(
      'XML/BackingStory.xml',
      generateBackingStoryXml(this.uidRegistry.next('BackingStory'))
    );

    for (const masterSpread of document.masterSpreads) {
      const path = `MasterSpreads/${masterSpread.name}.xml`;
      parts.register({ path, name: masterSpread.name, kind: 'master-spread' });
      zip.file(path, generateMasterSpreadXml(masterSpread));
    }

    for (const image of document.embeddedImages) {
      parts.register({
        path: image.assetPath,
        name: image.fileName,
        kind: 'resource'
      });
      zip.file(image.assetPath, image.data);
    }

    document.stories.forEach((story, index) => {
      const path = `Stories/Story_${index + 1}.xml`;
      parts.register({ path, name: `Story_${index + 1}`, kind: 'story' });
      zip.file(path, generateStoryXml(story));
    });

    document.pages.forEach((page, index) => {
      const path = `Spreads/Spread_${index + 1}.xml`;
      parts.register({ path, name: `Spread_${index + 1}`, kind: 'spread' });
      zip.file(path, generateSpreadXml(page, document));
    });

    zip.file('designmap.xml', generateDesignMapXml(document, parts.list()));
    zip.file('META-INF/container.xml', generateContainerXml());

    return zip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 }
    });
  }

  /**
   * Projects the current fluent state into a serializable document graph.
   */
  toDocumentModel(): DocumentModel {
    return {
      id: this.documentId,
      name: this.config.documentName ?? 'InDiMarx Document',
      unit: 'pt',
      bleed: toInternalUnits(this.config.bleed, this.config.unit),
      facingPages: this.config.facingPages,
      ...(this.grid ? { grid: { ...this.grid } } : {}),
      pages: this.pages.map((page) => page.toPageModel()),
      stories: [...this.stories],
      swatches: [...this.swatches],
      characterStyles: [...this.characterStyles],
      paragraphStyles: [...this.paragraphStyles],
      embeddedImages: [...this.embeddedImages],
      layers: [...this.layers.values()],
      masterSpreads: [...this.masterSpreads]
    };
  }

  private ensureLayer(
    name: string,
    options: Partial<Pick<LayerModel, 'visible' | 'locked' | 'printable'>> = {}
  ): LayerModel {
    const existing = this.layers.get(name);
    if (existing) {
      return existing;
    }

    const layer: LayerModel = {
      id: this.uidRegistry.next('Layer'),
      name,
      visible: options.visible ?? true,
      locked: options.locked ?? false,
      printable: options.printable ?? true
    };
    this.layers.set(name, layer);
    return layer;
  }

  private createDefaultMasterSpread(
    width: number,
    height: number
  ): MasterSpreadModel {
    return {
      id: this.uidRegistry.next('MasterSpread'),
      self: this.uidRegistry.next('u'),
      name: 'MasterSpread_1',
      namePrefix: 'A',
      baseName: 'Parent',
      pageCount: this.config.facingPages ? 2 : 1,
      allowPageShuffle: true,
      width,
      height
    };
  }

  private ensureStyleNameAvailable(
    name: string,
    existingNames: readonly string[],
    kind: string
  ): void {
    if (existingNames.includes(name)) {
      throw new Error(`A ${kind} named "${name}" already exists.`);
    }
  }

  private resolveCharacterStyleSelf(name?: string): string | undefined {
    if (typeof name === 'undefined') {
      return undefined;
    }

    const style = this.characterStyles.find((entry) => entry.name === name);
    if (style) {
      return style.self;
    }

    return this.ensureCharacterStyle(name).self;
  }

  private resolveParagraphStyleSelf(name?: string): string | undefined {
    if (typeof name === 'undefined') {
      return undefined;
    }

    const style = this.paragraphStyles.find((entry) => entry.name === name);
    if (style) {
      return style.self;
    }

    return this.ensureParagraphStyle(name).self;
  }

  private ensureCharacterStyle(
    name: string,
    options: CharacterStyleOptions = {}
  ): CharacterStyleModel {
    this.ensureStyleNameAvailable(
      name,
      this.characterStyles.map((style) => style.name),
      'character style'
    );
    const basedOn = options.basedOn
      ? (this.resolveCharacterStyleSelf(options.basedOn) ?? options.basedOn)
      : undefined;
    const fillColor =
      typeof options.fillColor !== 'undefined'
        ? resolveNamedFillColor(options.fillColor)
        : undefined;
    const style: CharacterStyleModel = {
      id: this.uidRegistry.next('CharacterStyle'),
      self: `CharacterStyle/${this.uidRegistry.next('u')}`,
      name,
      ...(basedOn ? { basedOn } : {}),
      ...(fillColor ? { fillColor } : {}),
      ...(options.fontFamily ? { fontFamily: options.fontFamily } : {}),
      ...(options.fontStyle ? { fontStyle: options.fontStyle } : {}),
      ...(typeof options.pointSize === 'number'
        ? { pointSize: options.pointSize }
        : {}),
      ...(typeof options.leading === 'number'
        ? { leading: options.leading }
        : {}),
      ...(typeof options.tracking === 'number'
        ? { tracking: options.tracking }
        : {}),
      ...(typeof options.underline === 'boolean'
        ? { underline: options.underline }
        : {})
    };
    this.characterStyles.push(style);
    return style;
  }

  private ensureParagraphStyle(
    name: string,
    options: ParagraphStyleOptions = {}
  ): ParagraphStyleModel {
    this.ensureStyleNameAvailable(
      name,
      this.paragraphStyles.map((style) => style.name),
      'paragraph style'
    );
    const basedOn = options.basedOn
      ? (this.resolveParagraphStyleSelf(options.basedOn) ?? options.basedOn)
      : undefined;
    const fillColor =
      typeof options.fillColor !== 'undefined'
        ? resolveNamedFillColor(options.fillColor)
        : undefined;
    const style: ParagraphStyleModel = {
      id: this.uidRegistry.next('ParagraphStyle'),
      self: `ParagraphStyle/${this.uidRegistry.next('u')}`,
      name,
      ...(basedOn ? { basedOn } : {}),
      ...(fillColor ? { fillColor } : {}),
      ...(typeof options.firstLineIndent === 'number'
        ? { firstLineIndent: options.firstLineIndent }
        : {}),
      ...(options.justification
        ? { justification: options.justification }
        : {}),
      ...(typeof options.leftIndent === 'number'
        ? { leftIndent: options.leftIndent }
        : {}),
      ...(typeof options.rightIndent === 'number'
        ? { rightIndent: options.rightIndent }
        : {}),
      ...(typeof options.spaceBefore === 'number'
        ? { spaceBefore: options.spaceBefore }
        : {}),
      ...(typeof options.spaceAfter === 'number'
        ? { spaceAfter: options.spaceAfter }
        : {})
    };
    this.paragraphStyles.push(style);
    return style;
  }
}

export { InDiMarx as OpenIDML };

interface NormalizedIDMLConfig {
  unit: NonNullable<IDMLConfig['unit']>;
  bleed: number;
  facingPages: boolean;
  defaultPageSize?: IDMLConfig['defaultPageSize'];
  documentName?: string;
}

type SwatchColor =
  | readonly [number, number, number, number]
  | {
      readonly c: number;
      readonly m: number;
      readonly y: number;
      readonly k: number;
    };
