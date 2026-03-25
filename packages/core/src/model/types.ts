/**
 * Supported public measurement units.
 */
export type Unit = 'pt' | 'mm';

/**
 * InDesign geometric bounds are expressed as [top, left, bottom, right].
 */
export type GeometricBounds = readonly [number, number, number, number];

/**
 * Mutable tuple used internally before final serialization.
 */
export type Rect = [number, number, number, number];

/**
 * CMYK swatch definition in percentage points from 0 to 100.
 */
export type CMYKColor =
  | readonly [number, number, number, number]
  | {
      readonly c: number;
      readonly m: number;
      readonly y: number;
      readonly k: number;
    };

/**
 * Public fill color input accepted by frame APIs.
 */
export type FillColor = string | CMYKColor;

/**
 * Orientation of a page guide.
 */
export type GuideOrientation = 'horizontal' | 'vertical';

/**
 * Supported paragraph justifications for paragraph styles.
 */
export type ParagraphJustification = 'left' | 'center' | 'right' | 'justify';

/**
 * Supported inline capitalization modes for character runs.
 */
export type Capitalization = 'normal' | 'allCaps' | 'smallCaps';

/**
 * Binary image source accepted by the image frame API.
 */
export type BinarySource = Uint8Array | ArrayBuffer | ArrayBufferView;

/**
 * Stroke weight in points.
 */
export type StrokeWeight = number;

/**
 * Point object for future geometry helpers and plugin APIs.
 */
export interface Point {
  readonly x: number;
  readonly y: number;
  readonly unit?: Unit;
}

/**
 * Root configuration for document creation.
 */
export interface IDMLConfig {
  readonly unit?: Unit;
  readonly bleed?: number;
  readonly facingPages?: boolean;
  readonly defaultPageSize?: {
    readonly width: number;
    readonly height: number;
  };
  readonly documentName?: string;
}

/**
 * Document-level grid settings used for baseline and document grid serialization.
 */
export interface DocumentGridOptions {
  readonly baselineStart?: number;
  readonly baselineDivision?: number;
  readonly horizontalSpacing?: number;
  readonly verticalSpacing?: number;
  readonly showBaselineGrid?: boolean;
  readonly showDocumentGrid?: boolean;
  readonly snapToBaselineGrid?: boolean;
  readonly snapToDocumentGrid?: boolean;
}

/**
 * Page-level guide definition accepted by the page builder.
 */
export interface GuideOptions {
  readonly orientation: GuideOrientation;
  readonly position: number;
  readonly name?: string;
  readonly locked?: boolean;
  readonly visible?: boolean;
}

/**
 * Options for creating a text frame attached to a page.
 */
export interface TextRunOptions {
  readonly content: string;
  readonly characterStyle?: string;
  readonly fillColor?: FillColor;
  readonly fontFamily?: string;
  readonly fontStyle?: string;
  readonly pointSize?: number;
  readonly leading?: number;
  readonly tracking?: number;
  readonly kerning?: number;
  readonly baselineShift?: number;
  readonly capitalization?: Capitalization;
  readonly underline?: boolean;
}

export interface TextParagraphOptions {
  readonly content?: string;
  readonly characterStyle?: string;
  readonly paragraphStyle?: string;
  readonly runs?: readonly TextRunOptions[];
}

interface BaseTextFrameOptions {
  readonly content: string;
  readonly bounds: GeometricBounds;
  readonly fillColor?: FillColor;
  readonly layer?: string;
  readonly characterStyle?: string;
  readonly paragraphStyle?: string;
}

export interface TextFrameWithParagraphsOptions extends Omit<
  BaseTextFrameOptions,
  'content'
> {
  readonly content?: string;
  readonly paragraphs: readonly TextParagraphOptions[];
}

export type TextFrameOptions =
  | BaseTextFrameOptions
  | TextFrameWithParagraphsOptions;

export interface RectangleOptions {
  readonly bounds: GeometricBounds;
  readonly fillColor?: FillColor;
  readonly strokeColor?: FillColor;
  readonly strokeWeight?: StrokeWeight;
  readonly layer?: string;
}

/**
 * Document-wide defaults for text frames.
 */
export interface TextLayoutDefaults {
  readonly layer?: string;
  readonly fillColor?: FillColor;
}

/**
 * Document-wide defaults for shape-like layout elements.
 */
export interface ShapeLayoutDefaults {
  readonly layer?: string;
  readonly fillColor?: FillColor;
  readonly strokeColor?: FillColor;
  readonly strokeWeight?: StrokeWeight;
}

/**
 * Document-wide defaults for layout builders.
 */
export interface LayoutDefaults {
  readonly defaultLayer?: string;
  readonly text?: TextLayoutDefaults;
  readonly shapes?: ShapeLayoutDefaults;
}

/**
 * Options for embedding an image into the document package.
 */
export interface ImageFrameOptions {
  readonly data: BinarySource;
  readonly fileName: string;
  readonly mimeType: string;
  readonly bounds: GeometricBounds;
  readonly layer?: string;
}

/**
 * Options used to register a character style in the document model.
 */
export interface CharacterStyleOptions {
  readonly basedOn?: string;
  readonly fillColor?: FillColor;
  readonly fontFamily?: string;
  readonly fontStyle?: string;
  readonly pointSize?: number;
  readonly leading?: number;
  readonly tracking?: number;
  readonly underline?: boolean;
}

/**
 * Options used to register a paragraph style in the document model.
 */
export interface ParagraphStyleOptions {
  readonly basedOn?: string;
  readonly fillColor?: FillColor;
  readonly firstLineIndent?: number;
  readonly justification?: ParagraphJustification;
  readonly leftIndent?: number;
  readonly rightIndent?: number;
  readonly spaceBefore?: number;
  readonly spaceAfter?: number;
}

/**
 * Document-wide defaults applied to future text frames when explicit styles are omitted.
 */
export interface TextStyleDefaults {
  readonly characterStyle?: string;
  readonly paragraphStyle?: string;
}
