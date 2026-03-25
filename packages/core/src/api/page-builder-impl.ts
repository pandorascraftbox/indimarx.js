import type { PageBuilder } from './page-builder';
import type {
  EmbeddedImageModel,
  GuideModel,
  ImageFrameModel,
  PageModel,
  RectangleFrameModel,
  StoryModel,
  TextFrameModel
} from '../model/entities';
import type { PageSnapshot } from '../model/snapshot';
import type {
  GuideOptions,
  ImageFrameOptions,
  LayoutDefaults,
  RectangleOptions,
  TextParagraphOptions,
  TextFrameOptions,
  Unit
} from '../model/types';
import {
  normalizeBinarySource,
  normalizeFileName,
  normalizeRect,
  resolveStructuredParagraphContent,
  normalizeStrokeWeight,
  resolveNamedFillColor
} from '../model/validation';
import type { UidRegistry } from '../registry/uid-registry';
import { rectToInternalUnits, toInternalUnits } from '../units/measurement';

interface PageBuilderContext {
  readonly defaultLayer: string;
  readonly documentUnit: Unit;
  readonly uidRegistry: UidRegistry;
  readonly registerStory: (story: StoryModel) => void;
  readonly registerImage: (image: EmbeddedImageModel) => void;
  readonly registerLayer: (layerName: string) => void;
  readonly getLayoutDefaults: () => LayoutDefaults;
  readonly getTextStyleDefaults: () => {
    readonly characterStyle?: string;
    readonly paragraphStyle?: string;
  };
  readonly resolveCharacterStyle: (styleName?: string) => string | undefined;
  readonly resolveParagraphStyle: (styleName?: string) => string | undefined;
}

/**
 * Mutable page builder used by the public API.
 */
export class PageBuilderImpl implements PageBuilder {
  private readonly textFrames: TextFrameModel[] = [];
  private readonly rectangles: RectangleFrameModel[] = [];
  private readonly imageFrames: ImageFrameModel[] = [];
  private readonly guides: GuideModel[] = [];

  constructor(
    private readonly page: PageModel,
    private readonly context: PageBuilderContext
  ) {}

  /**
   * Adds a text frame to the page and automatically creates the backing story.
   */
  addTextFrame(options: TextFrameOptions): this {
    const normalizedBounds = rectToInternalUnits(
      normalizeRect(options.bounds),
      this.context.documentUnit
    );
    const defaults = this.context.getTextStyleDefaults();
    const layoutDefaults = this.context.getLayoutDefaults();
    const resolvedCharacterStyleName =
      options.characterStyle ?? defaults.characterStyle;
    const resolvedParagraphStyleName =
      options.paragraphStyle ?? defaults.paragraphStyle;
    const resolvedCharacterStyleSelf = resolvedCharacterStyleName
      ? (this.context.resolveCharacterStyle(resolvedCharacterStyleName) ??
        resolvedCharacterStyleName)
      : undefined;
    const resolvedParagraphStyleSelf = resolvedParagraphStyleName
      ? (this.context.resolveParagraphStyle(resolvedParagraphStyleName) ??
        resolvedParagraphStyleName)
      : undefined;
    const layerName =
      options.layer ??
      layoutDefaults.text?.layer ??
      layoutDefaults.defaultLayer ??
      this.context.defaultLayer;
    const fillColor = resolveNamedFillColor(
      options.fillColor ?? layoutDefaults.text?.fillColor
    );
    const storyParagraphs = this.buildStoryParagraphs(
      options,
      resolvedCharacterStyleName,
      resolvedParagraphStyleName
    );
    const storyContent = storyParagraphs
      .map((paragraph) => paragraph.content)
      .join('\n');
    const story: StoryModel = {
      id: this.context.uidRegistry.next('Story'),
      self: this.context.uidRegistry.next('u'),
      content: storyContent,
      ...(resolvedCharacterStyleSelf
        ? { characterStyleSelf: resolvedCharacterStyleSelf }
        : {}),
      ...(resolvedParagraphStyleSelf
        ? { paragraphStyleSelf: resolvedParagraphStyleSelf }
        : {}),
      ...(storyParagraphs.length > 0 ? { paragraphs: storyParagraphs } : {})
    };
    const textFrame: TextFrameModel = {
      id: this.context.uidRegistry.next('TextFrame'),
      self: this.context.uidRegistry.next('u'),
      storyId: story.id,
      storySelf: story.self,
      bounds: normalizedBounds,
      layerName,
      ...(fillColor ? { fillColor } : {}),
      ...(resolvedCharacterStyleSelf
        ? { characterStyle: resolvedCharacterStyleSelf }
        : {}),
      ...(resolvedParagraphStyleSelf
        ? { paragraphStyle: resolvedParagraphStyleSelf }
        : {})
    };

    this.context.registerStory(story);
    this.context.registerLayer(layerName);
    this.textFrames.push(textFrame);
    return this;
  }

  private buildStoryParagraphs(
    options: TextFrameOptions,
    defaultCharacterStyleName?: string,
    defaultParagraphStyleName?: string
  ): NonNullable<StoryModel['paragraphs']> {
    if ('paragraphs' in options) {
      if (options.paragraphs.length === 0) {
        throw new Error(
          'Structured text frames require at least one paragraph.'
        );
      }

      return options.paragraphs.map((paragraph) =>
        this.buildStructuredParagraph(
          paragraph,
          defaultCharacterStyleName,
          defaultParagraphStyleName
        )
      );
    }

    const content =
      'content' in options && typeof options.content === 'string'
        ? options.content
        : '';
    return content.split(/\r\n|\r|\n/).map((paragraph) => {
      const run = defaultCharacterStyleName
        ? {
            content: paragraph,
            characterStyleSelf:
              this.context.resolveCharacterStyle(defaultCharacterStyleName) ??
              defaultCharacterStyleName
          }
        : {
            content: paragraph
          };

      return {
        content: paragraph,
        ...(defaultParagraphStyleName
          ? {
              paragraphStyleSelf:
                this.context.resolveParagraphStyle(defaultParagraphStyleName) ??
                defaultParagraphStyleName
            }
          : {}),
        runs: [run]
      };
    });
  }

  private buildStructuredParagraph(
    paragraph: TextParagraphOptions,
    defaultCharacterStyleName?: string,
    defaultParagraphStyleName?: string
  ): NonNullable<StoryModel['paragraphs']>[number] {
    const paragraphStyleName =
      paragraph.paragraphStyle ?? defaultParagraphStyleName;
    const paragraphCharacterStyleName =
      paragraph.characterStyle ?? defaultCharacterStyleName;
    const paragraphContent = resolveStructuredParagraphContent(paragraph);
    const runs =
      paragraph.runs && paragraph.runs.length > 0
        ? paragraph.runs.map((run) => {
            const characterStyleName =
              run.characterStyle ?? paragraphCharacterStyleName;
            const fillColor = resolveNamedFillColor(run.fillColor);
            return characterStyleName
              ? {
                  content: run.content,
                  characterStyleSelf:
                    this.context.resolveCharacterStyle(characterStyleName) ??
                    characterStyleName,
                  ...(fillColor ? { fillColor } : {}),
                  ...(run.fontFamily ? { fontFamily: run.fontFamily } : {}),
                  ...(run.fontStyle ? { fontStyle: run.fontStyle } : {}),
                  ...(typeof run.pointSize === 'number'
                    ? { pointSize: run.pointSize }
                    : {}),
                  ...(typeof run.leading === 'number'
                    ? { leading: run.leading }
                    : {}),
                  ...(typeof run.tracking === 'number'
                    ? { tracking: run.tracking }
                    : {}),
                  ...(typeof run.kerning === 'number'
                    ? { kerning: run.kerning }
                    : {}),
                  ...(typeof run.baselineShift === 'number'
                    ? { baselineShift: run.baselineShift }
                    : {}),
                  ...(run.capitalization
                    ? { capitalization: run.capitalization }
                    : {}),
                  ...(typeof run.underline === 'boolean'
                    ? { underline: run.underline }
                    : {})
                }
              : {
                  content: run.content,
                  ...(fillColor ? { fillColor } : {}),
                  ...(run.fontFamily ? { fontFamily: run.fontFamily } : {}),
                  ...(run.fontStyle ? { fontStyle: run.fontStyle } : {}),
                  ...(typeof run.pointSize === 'number'
                    ? { pointSize: run.pointSize }
                    : {}),
                  ...(typeof run.leading === 'number'
                    ? { leading: run.leading }
                    : {}),
                  ...(typeof run.tracking === 'number'
                    ? { tracking: run.tracking }
                    : {}),
                  ...(typeof run.kerning === 'number'
                    ? { kerning: run.kerning }
                    : {}),
                  ...(typeof run.baselineShift === 'number'
                    ? { baselineShift: run.baselineShift }
                    : {}),
                  ...(run.capitalization
                    ? { capitalization: run.capitalization }
                    : {}),
                  ...(typeof run.underline === 'boolean'
                    ? { underline: run.underline }
                    : {})
                };
          })
        : [
            paragraphCharacterStyleName
              ? {
                  content: paragraphContent,
                  characterStyleSelf:
                    this.context.resolveCharacterStyle(
                      paragraphCharacterStyleName
                    ) ?? paragraphCharacterStyleName
                }
              : {
                  content: paragraphContent
                }
          ];

    return {
      content: paragraphContent,
      ...(paragraphStyleName
        ? {
            paragraphStyleSelf:
              this.context.resolveParagraphStyle(paragraphStyleName) ??
              paragraphStyleName
          }
        : {}),
      runs
    };
  }

  /**
   * Adds a page guide that can later be rendered in a playground or editor.
   */
  addGuide(options: GuideOptions): this {
    const guide: GuideModel = {
      id: this.context.uidRegistry.next('Guide'),
      self: this.context.uidRegistry.next('u'),
      orientation: options.orientation,
      position: toInternalUnits(options.position, this.context.documentUnit),
      ...(options.name ? { name: options.name } : {}),
      locked: options.locked ?? false,
      visible: options.visible ?? true
    };

    this.guides.push(guide);
    return this;
  }

  /**
   * Adds a rectangle shape to the page.
   */
  addRectangle(options: RectangleOptions): this {
    const normalizedBounds = rectToInternalUnits(
      normalizeRect(options.bounds),
      this.context.documentUnit
    );
    const layoutDefaults = this.context.getLayoutDefaults();
    const layerName =
      options.layer ??
      layoutDefaults.shapes?.layer ??
      layoutDefaults.defaultLayer ??
      this.context.defaultLayer;
    const fillColor = resolveNamedFillColor(
      options.fillColor ?? layoutDefaults.shapes?.fillColor
    );
    const strokeColor = resolveNamedFillColor(
      options.strokeColor ?? layoutDefaults.shapes?.strokeColor
    );
    const strokeWeight = normalizeStrokeWeight(
      typeof options.strokeWeight !== 'undefined'
        ? options.strokeWeight
        : layoutDefaults.shapes?.strokeWeight
    );
    const rectangle: RectangleFrameModel = {
      id: this.context.uidRegistry.next('Rectangle'),
      self: this.context.uidRegistry.next('u'),
      bounds: normalizedBounds,
      layerName,
      ...(fillColor ? { fillColor } : {}),
      ...(strokeColor ? { strokeColor } : {}),
      ...(typeof strokeWeight === 'number' ? { strokeWeight } : {})
    };

    this.context.registerLayer(layerName);
    this.rectangles.push(rectangle);
    return this;
  }

  /**
   * Adds an image frame and registers the binary asset for packaging.
   */
  addImageFrame(options: ImageFrameOptions): this {
    const normalizedBounds = rectToInternalUnits(
      normalizeRect(options.bounds),
      this.context.documentUnit
    );
    const fileName = normalizeFileName(options.fileName);
    const image: EmbeddedImageModel = {
      id: this.context.uidRegistry.next('Image'),
      self: this.context.uidRegistry.next('u'),
      fileName,
      mimeType: options.mimeType,
      assetPath: `Links/${this.context.uidRegistry.next('asset')}-${fileName}`,
      data: normalizeBinarySource(options.data)
    };
    const layoutDefaults = this.context.getLayoutDefaults();
    const layerName =
      options.layer ?? layoutDefaults.defaultLayer ?? this.context.defaultLayer;
    const imageFrame: ImageFrameModel = {
      id: this.context.uidRegistry.next('ImageFrame'),
      self: this.context.uidRegistry.next('u'),
      imageId: image.id,
      imageSelf: image.self,
      fileName: image.fileName,
      mimeType: image.mimeType,
      assetPath: image.assetPath,
      bounds: normalizedBounds,
      layerName
    };

    this.context.registerImage(image);
    this.context.registerLayer(layerName);
    this.imageFrames.push(imageFrame);
    return this;
  }

  getTextFrames(): readonly TextFrameModel[] {
    return this.textFrames;
  }

  getRectangles(): readonly RectangleFrameModel[] {
    return this.rectangles;
  }

  getImageFrames(): readonly ImageFrameModel[] {
    return this.imageFrames;
  }

  getGuides(): readonly GuideModel[] {
    return this.guides;
  }

  toPageModel(): PageModel {
    return {
      ...this.page,
      textFrames: [...this.textFrames],
      rectangles: [...this.rectangles],
      imageFrames: [...this.imageFrames],
      guides: [...this.guides]
    };
  }

  toSnapshot(stories: readonly StoryModel[]): PageSnapshot {
    return {
      id: this.page.id,
      width: this.page.width,
      height: this.page.height,
      unit: this.page.unit,
      guides: this.guides.map((guide) => ({
        id: guide.id,
        self: guide.self,
        orientation: guide.orientation,
        position: guide.position,
        ...(guide.name ? { name: guide.name } : {}),
        ...(typeof guide.locked === 'boolean' ? { locked: guide.locked } : {}),
        ...(typeof guide.visible === 'boolean'
          ? { visible: guide.visible }
          : {})
      })),
      textFrames: this.textFrames.map((frame) => {
        const story = stories.find(
          (candidate) => candidate.id === frame.storyId
        );
        const snapshot = {
          id: frame.id,
          storyId: frame.storyId,
          bounds: frame.bounds,
          content: story?.content ?? '',
          ...(story?.paragraphs
            ? {
                paragraphs: story.paragraphs.map((paragraph) => ({
                  content: paragraph.content,
                  ...(paragraph.paragraphStyleSelf
                    ? { paragraphStyle: paragraph.paragraphStyleSelf }
                    : {}),
                  runs: paragraph.runs.map((run) => ({
                    content: run.content,
                    ...(run.characterStyleSelf
                      ? { characterStyle: run.characterStyleSelf }
                      : {}),
                    ...(run.fillColor ? { fillColor: run.fillColor } : {}),
                    ...(run.fontFamily ? { fontFamily: run.fontFamily } : {}),
                    ...(run.fontStyle ? { fontStyle: run.fontStyle } : {}),
                    ...(typeof run.pointSize === 'number'
                      ? { pointSize: run.pointSize }
                      : {}),
                    ...(typeof run.leading === 'number'
                      ? { leading: run.leading }
                      : {}),
                    ...(typeof run.tracking === 'number'
                      ? { tracking: run.tracking }
                      : {}),
                    ...(typeof run.kerning === 'number'
                      ? { kerning: run.kerning }
                      : {}),
                    ...(typeof run.baselineShift === 'number'
                      ? { baselineShift: run.baselineShift }
                      : {}),
                    ...(run.capitalization
                      ? { capitalization: run.capitalization }
                      : {}),
                    ...(typeof run.underline === 'boolean'
                      ? { underline: run.underline }
                      : {})
                  }))
                }))
              }
            : {})
        };
        if (frame.fillColor) {
          return {
            ...snapshot,
            fillColor: frame.fillColor,
            ...(frame.characterStyle
              ? { characterStyle: frame.characterStyle }
              : {}),
            ...(frame.paragraphStyle
              ? { paragraphStyle: frame.paragraphStyle }
              : {})
          };
        }
        return {
          ...snapshot,
          ...(frame.characterStyle
            ? { characterStyle: frame.characterStyle }
            : {}),
          ...(frame.paragraphStyle
            ? { paragraphStyle: frame.paragraphStyle }
            : {})
        };
      }),
      rectangles: this.rectangles.map((rectangle) => ({
        id: rectangle.id,
        bounds: rectangle.bounds,
        ...(rectangle.fillColor ? { fillColor: rectangle.fillColor } : {}),
        ...(rectangle.strokeColor
          ? { strokeColor: rectangle.strokeColor }
          : {}),
        ...(typeof rectangle.strokeWeight === 'number'
          ? { strokeWeight: rectangle.strokeWeight }
          : {})
      })),
      imageFrames: this.imageFrames.map((frame) => ({
        id: frame.id,
        imageId: frame.imageId,
        bounds: frame.bounds,
        fileName: frame.fileName,
        mimeType: frame.mimeType
      }))
    };
  }
}
