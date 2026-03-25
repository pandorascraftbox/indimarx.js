import type {
  BinarySource,
  CMYKColor,
  FillColor,
  Rect,
  TextParagraphOptions
} from './types';

function isCmykObject(color: CMYKColor): color is {
  readonly c: number;
  readonly m: number;
  readonly y: number;
  readonly k: number;
} {
  return !Array.isArray(color);
}

export function normalizeCmyk(
  color: CMYKColor
): readonly [number, number, number, number] {
  const tuple = isCmykObject(color)
    ? ([color.c, color.m, color.y, color.k] as const)
    : color;
  for (const value of tuple) {
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      throw new Error(
        `CMYK values must be finite numbers between 0 and 100. Received ${value}.`
      );
    }
  }
  return tuple;
}

export function normalizeRect(
  bounds: readonly [number, number, number, number]
): Rect {
  const [top, left, bottom, right] = bounds;
  if (![top, left, bottom, right].every((value) => Number.isFinite(value))) {
    throw new Error('Geometric bounds must contain finite numbers.');
  }
  if (bottom <= top) {
    throw new Error(
      `Rect bottom must be greater than top. Received [${bounds.join(', ')}].`
    );
  }
  if (right <= left) {
    throw new Error(
      `Rect right must be greater than left. Received [${bounds.join(', ')}].`
    );
  }
  return [top, left, bottom, right];
}

export function resolveNamedFillColor(
  fillColor: FillColor | undefined
): string | undefined {
  if (typeof fillColor === 'undefined') {
    return undefined;
  }

  if (typeof fillColor === 'string') {
    return fillColor;
  }

  throw new Error(
    'Inline CMYK fill colors are not yet supported on frames. Register a swatch and pass its name.'
  );
}

/**
 * Converts a binary source into a canonical Uint8Array for packaging.
 */
export function normalizeBinarySource(source: BinarySource): Uint8Array {
  if (source instanceof Uint8Array) {
    return source;
  }

  if (ArrayBuffer.isView(source)) {
    return new Uint8Array(
      source.buffer.slice(
        source.byteOffset,
        source.byteOffset + source.byteLength
      )
    );
  }

  return new Uint8Array(source);
}

/**
 * Strips directory segments from a file name so embedded assets stay package-safe.
 */
export function normalizeFileName(fileName: string): string {
  const trimmed = fileName.trim();
  const parts = trimmed.split(/[\\/]/);
  return parts[parts.length - 1] ?? trimmed;
}

export function normalizeStrokeWeight(
  weight: number | undefined
): number | undefined {
  if (typeof weight === 'undefined') {
    return undefined;
  }
  if (!Number.isFinite(weight) || weight < 0) {
    throw new Error(
      `Stroke weight must be a finite number greater than or equal to 0. Received ${weight}.`
    );
  }
  return weight;
}

/**
 * Resolves structured paragraph content and rejects inconsistent paragraph/run combinations.
 */
export function resolveStructuredParagraphContent(
  paragraph: TextParagraphOptions
): string {
  if (paragraph.runs && paragraph.runs.length > 0) {
    const concatenatedRuns = paragraph.runs.map((run) => run.content).join('');
    if (
      typeof paragraph.content === 'string' &&
      paragraph.content !== concatenatedRuns
    ) {
      throw new Error(
        'Structured paragraph content must match the concatenated text runs.'
      );
    }
    return paragraph.content ?? concatenatedRuns;
  }

  return paragraph.content ?? '';
}
