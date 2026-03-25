import type {
  Capitalization,
  DocumentGridOptions,
  GuideOptions,
  ParagraphJustification,
  Rect,
  Unit
} from './types';

export interface SwatchModel {
  readonly id: string;
  readonly name: string;
  readonly cmyk: readonly [number, number, number, number];
}

export interface EmbeddedImageModel {
  readonly id: string;
  readonly self: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly assetPath: string;
  readonly data: Uint8Array;
}

export interface LayerModel {
  readonly id: string;
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly printable: boolean;
}

export interface MasterSpreadModel {
  readonly id: string;
  readonly self: string;
  readonly name: string;
  readonly namePrefix: string;
  readonly baseName: string;
  readonly pageCount: number;
  readonly allowPageShuffle: boolean;
  readonly width: number;
  readonly height: number;
}

export interface StoryRunModel {
  readonly content: string;
  readonly characterStyleSelf?: string;
  readonly fillColor?: string;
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

export interface StoryParagraphModel {
  readonly content: string;
  readonly paragraphStyleSelf?: string;
  readonly runs: readonly StoryRunModel[];
}

export interface StoryModel {
  readonly id: string;
  readonly self: string;
  readonly content: string;
  readonly characterStyleSelf?: string;
  readonly paragraphStyleSelf?: string;
  readonly paragraphs?: readonly StoryParagraphModel[];
}

export interface GuideModel extends GuideOptions {
  readonly id: string;
  readonly self: string;
}

export interface DocumentGridModel extends DocumentGridOptions {
  readonly id: string;
  readonly self: string;
}

export interface TextFrameModel {
  readonly id: string;
  readonly self: string;
  readonly storyId: string;
  readonly storySelf: string;
  readonly bounds: Rect;
  readonly fillColor?: string;
  readonly layerName: string;
  readonly characterStyle?: string;
  readonly paragraphStyle?: string;
}

export interface RectangleFrameModel {
  readonly id: string;
  readonly self: string;
  readonly bounds: Rect;
  readonly fillColor?: string;
  readonly strokeColor?: string;
  readonly strokeWeight?: number;
  readonly layerName: string;
}

export interface ImageFrameModel {
  readonly id: string;
  readonly self: string;
  readonly imageId: string;
  readonly imageSelf: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly assetPath: string;
  readonly bounds: Rect;
  readonly layerName: string;
}

export interface PageModel {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly unit: Unit;
  readonly appliedMaster: string;
  readonly guides: GuideModel[];
  readonly textFrames: TextFrameModel[];
  readonly rectangles: RectangleFrameModel[];
  readonly imageFrames: ImageFrameModel[];
}

export interface CharacterStyleModel {
  readonly id: string;
  readonly self: string;
  readonly name: string;
  readonly basedOn?: string;
  readonly fillColor?: string;
  readonly fontFamily?: string;
  readonly fontStyle?: string;
  readonly pointSize?: number;
  readonly leading?: number;
  readonly tracking?: number;
  readonly underline?: boolean;
}

export interface ParagraphStyleModel {
  readonly id: string;
  readonly self: string;
  readonly name: string;
  readonly basedOn?: string;
  readonly fillColor?: string;
  readonly firstLineIndent?: number;
  readonly justification?: ParagraphJustification;
  readonly leftIndent?: number;
  readonly rightIndent?: number;
  readonly spaceBefore?: number;
  readonly spaceAfter?: number;
}

export interface DocumentModel {
  readonly id: string;
  readonly name: string;
  readonly unit: Unit;
  readonly bleed: number;
  readonly facingPages: boolean;
  readonly grid?: DocumentGridModel;
  readonly pages: PageModel[];
  readonly stories: StoryModel[];
  readonly swatches: SwatchModel[];
  readonly embeddedImages: readonly EmbeddedImageModel[];
  readonly layers: readonly LayerModel[];
  readonly masterSpreads: readonly MasterSpreadModel[];
  readonly characterStyles: readonly CharacterStyleModel[];
  readonly paragraphStyles: readonly ParagraphStyleModel[];
}
