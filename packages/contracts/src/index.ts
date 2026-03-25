/**
 * Shared measurement units used by UI tooling and snapshots.
 */
export type Unit = 'pt' | 'mm';

/**
 * Geometric bounds in InDesign order: [top, left, bottom, right].
 */
export type GeometricBounds = readonly [number, number, number, number];

export interface SwatchSnapshot {
  readonly id: string;
  readonly name: string;
  readonly cmyk: readonly [number, number, number, number];
}

export interface CharacterStyleSnapshot {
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

export interface ParagraphStyleSnapshot {
  readonly id: string;
  readonly self: string;
  readonly name: string;
  readonly basedOn?: string;
  readonly fillColor?: string;
  readonly firstLineIndent?: number;
  readonly justification?: 'left' | 'center' | 'right' | 'justify';
  readonly leftIndent?: number;
  readonly rightIndent?: number;
  readonly spaceBefore?: number;
  readonly spaceAfter?: number;
}

export interface EmbeddedImageSnapshot {
  readonly id: string;
  readonly self: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly assetPath: string;
  readonly data: Uint8Array;
}

export interface DocumentGridSnapshot {
  readonly id: string;
  readonly self: string;
  readonly baselineStart?: number;
  readonly baselineDivision?: number;
  readonly horizontalSpacing?: number;
  readonly verticalSpacing?: number;
  readonly showBaselineGrid?: boolean;
  readonly showDocumentGrid?: boolean;
  readonly snapToBaselineGrid?: boolean;
  readonly snapToDocumentGrid?: boolean;
}

export interface GuideSnapshot {
  readonly id: string;
  readonly self: string;
  readonly orientation: 'horizontal' | 'vertical';
  readonly position: number;
  readonly name?: string;
  readonly locked?: boolean;
  readonly visible?: boolean;
}

export interface LayerSnapshot {
  readonly id: string;
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly printable: boolean;
}

export interface TextFrameSnapshot {
  readonly id: string;
  readonly storyId: string;
  readonly bounds: GeometricBounds;
  readonly fillColor?: string;
  readonly paragraphStyle?: string;
  readonly characterStyle?: string;
  readonly content: string;
  readonly paragraphs?: readonly TextParagraphSnapshot[];
}

export interface TextRunSnapshot {
  readonly content: string;
  readonly characterStyle?: string;
  readonly fillColor?: string;
  readonly fontFamily?: string;
  readonly fontStyle?: string;
  readonly pointSize?: number;
  readonly leading?: number;
  readonly tracking?: number;
  readonly kerning?: number;
  readonly baselineShift?: number;
  readonly capitalization?: 'normal' | 'allCaps' | 'smallCaps';
  readonly underline?: boolean;
}

export interface TextParagraphSnapshot {
  readonly content: string;
  readonly paragraphStyle?: string;
  readonly runs: readonly TextRunSnapshot[];
}

export interface RectangleSnapshot {
  readonly id: string;
  readonly bounds: GeometricBounds;
  readonly fillColor?: string;
  readonly strokeColor?: string;
  readonly strokeWeight?: number;
}

export interface ImageFrameSnapshot {
  readonly id: string;
  readonly imageId: string;
  readonly bounds: GeometricBounds;
  readonly fileName: string;
  readonly mimeType: string;
}

export interface PageSnapshot {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly unit: Unit;
  readonly guides: readonly GuideSnapshot[];
  readonly textFrames: readonly TextFrameSnapshot[];
  readonly rectangles: readonly RectangleSnapshot[];
  readonly imageFrames: readonly ImageFrameSnapshot[];
}

export interface DocumentSnapshot {
  readonly id: string;
  readonly unit: Unit;
  readonly bleed: number;
  readonly grid?: DocumentGridSnapshot;
  readonly pages: readonly PageSnapshot[];
  readonly swatches: readonly SwatchSnapshot[];
  readonly characterStyles: readonly CharacterStyleSnapshot[];
  readonly paragraphStyles: readonly ParagraphStyleSnapshot[];
  readonly embeddedImages: readonly EmbeddedImageSnapshot[];
  readonly layers: readonly LayerSnapshot[];
}
