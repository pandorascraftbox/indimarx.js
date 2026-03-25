import type {
  DocumentSnapshot,
  GuideSnapshot,
  PageSnapshot
} from '../model/snapshot';
import type { GeometricBounds } from '../model/types';

/**
 * Rendering options for the lightweight SVG snapshot renderer.
 */
export interface SnapshotSvgRenderOptions {
  /**
   * Zero-based page index to render. Defaults to the first page.
   */
  readonly pageIndex?: number;
  /**
   * Whether page guides should be drawn. Defaults to true.
   */
  readonly showGuides?: boolean;
  /**
   * Whether document and baseline grids should be drawn when present. Defaults to true.
   */
  readonly showGrid?: boolean;
  /**
   * Whether text labels and frame annotations should be drawn. Defaults to true.
   */
  readonly showLabels?: boolean;
  /**
   * Optional canvas padding in points around the rendered page.
   */
  readonly padding?: number;
  /**
   * Optional background color for the full SVG canvas.
   */
  readonly background?: string;
}

const DEFAULT_PADDING = 24;
const DEFAULT_BACKGROUND = '#f3efe6';

interface RenderContext {
  readonly page: PageSnapshot;
  readonly snapshot: DocumentSnapshot;
  readonly options: Required<SnapshotSvgRenderOptions>;
  readonly swatches: Map<string, string>;
}

/**
 * Renders a page snapshot as a self-contained SVG string for preview tooling.
 */
export function renderDocumentSnapshotToSvg(
  snapshot: DocumentSnapshot,
  options: SnapshotSvgRenderOptions = {}
): string {
  const page = snapshot.pages[options.pageIndex ?? 0];
  if (!page) {
    throw new Error(
      'Cannot render SVG preview because the requested page does not exist.'
    );
  }

  const resolvedOptions: Required<SnapshotSvgRenderOptions> = {
    pageIndex: options.pageIndex ?? 0,
    showGuides: options.showGuides ?? true,
    showGrid: options.showGrid ?? true,
    showLabels: options.showLabels ?? true,
    padding: options.padding ?? DEFAULT_PADDING,
    background: options.background ?? DEFAULT_BACKGROUND
  };

  const swatches = new Map<string, string>([
    ['None', 'transparent'],
    ['Paper', '#fffdf7'],
    ['Black', '#121212'],
    ['Registration', '#2c2c2c']
  ]);

  for (const swatch of snapshot.swatches) {
    swatches.set(swatch.name, cmykToHex(swatch.cmyk));
  }

  const context: RenderContext = {
    page,
    snapshot,
    options: resolvedOptions,
    swatches
  };

  const width = page.width + resolvedOptions.padding * 2;
  const height = page.height + resolvedOptions.padding * 2;
  const originX = resolvedOptions.padding;
  const originY = resolvedOptions.padding;

  const layers: string[] = [
    `<rect x="0" y="0" width="${formatNumber(width)}" height="${formatNumber(height)}" fill="${escapeXml(
      resolvedOptions.background
    )}" />`,
    `<g transform="translate(${formatNumber(originX)} ${formatNumber(originY)})">`,
    renderPageSurface(context)
  ];

  if (resolvedOptions.showGrid) {
    layers.push(renderDocumentGrid(context));
  }

  if (resolvedOptions.showGuides) {
    layers.push(renderGuides(context));
  }

  layers.push(renderRectangles(context));
  layers.push(renderImageFrames(context));
  layers.push(renderTextFrames(context));
  layers.push('</g>');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${formatNumber(width)}" height="${formatNumber(
      height
    )}" viewBox="0 0 ${formatNumber(width)} ${formatNumber(height)}" fill="none">`,
    layers.filter(Boolean).join(''),
    '</svg>'
  ].join('');
}

function renderPageSurface(context: RenderContext): string {
  return [
    `<rect x="0" y="0" width="${formatNumber(context.page.width)}" height="${formatNumber(
      context.page.height
    )}" rx="2" fill="#fffdf7" stroke="#1a1a1a" stroke-opacity="0.18" />`
  ].join('');
}

function renderDocumentGrid(context: RenderContext): string {
  const { grid } = context.snapshot;
  if (!grid) {
    return '';
  }

  const parts: string[] = ['<g opacity="0.6">'];

  if (grid.showDocumentGrid) {
    if (typeof grid.verticalSpacing === 'number' && grid.verticalSpacing > 0) {
      for (
        let x = grid.verticalSpacing;
        x < context.page.width;
        x += grid.verticalSpacing
      ) {
        parts.push(
          `<line x1="${formatNumber(x)}" y1="0" x2="${formatNumber(x)}" y2="${formatNumber(
            context.page.height
          )}" stroke="#d5dbe3" stroke-width="0.5" />`
        );
      }
    }
    if (
      typeof grid.horizontalSpacing === 'number' &&
      grid.horizontalSpacing > 0
    ) {
      for (
        let y = grid.horizontalSpacing;
        y < context.page.height;
        y += grid.horizontalSpacing
      ) {
        parts.push(
          `<line x1="0" y1="${formatNumber(y)}" x2="${formatNumber(context.page.width)}" y2="${formatNumber(
            y
          )}" stroke="#d5dbe3" stroke-width="0.5" />`
        );
      }
    }
  }

  if (
    grid.showBaselineGrid &&
    typeof grid.baselineDivision === 'number' &&
    grid.baselineDivision > 0
  ) {
    const start = grid.baselineStart ?? 0;
    for (let y = start; y < context.page.height; y += grid.baselineDivision) {
      parts.push(
        `<line x1="0" y1="${formatNumber(y)}" x2="${formatNumber(context.page.width)}" y2="${formatNumber(
          y
        )}" stroke="#f08c5a" stroke-opacity="0.45" stroke-width="0.5" />`
      );
    }
  }

  parts.push('</g>');
  return parts.join('');
}

function renderGuides(context: RenderContext): string {
  if (context.page.guides.length === 0) {
    return '';
  }

  const parts = ['<g>'];
  for (const guide of context.page.guides) {
    parts.push(renderGuide(guide, context.page));
  }
  parts.push('</g>');
  return parts.join('');
}

function renderGuide(guide: GuideSnapshot, page: PageSnapshot): string {
  const shared = `stroke="#1b6ef3" stroke-width="1" stroke-dasharray="6 4"`;
  if (guide.orientation === 'vertical') {
    return `<line x1="${formatNumber(guide.position)}" y1="0" x2="${formatNumber(
      guide.position
    )}" y2="${formatNumber(page.height)}" ${shared} />`;
  }
  return `<line x1="0" y1="${formatNumber(guide.position)}" x2="${formatNumber(page.width)}" y2="${formatNumber(
    guide.position
  )}" ${shared} />`;
}

function renderRectangles(context: RenderContext): string {
  return context.page.rectangles
    .map((rectangle) => {
      const [x, y, width, height] = boundsToBox(rectangle.bounds);
      return `<rect x="${formatNumber(x)}" y="${formatNumber(y)}" width="${formatNumber(
        width
      )}" height="${formatNumber(height)}" fill="${escapeXml(resolveColor(rectangle.fillColor, context))}" stroke="${escapeXml(
        resolveColor(rectangle.strokeColor, context)
      )}" stroke-width="${formatNumber(rectangle.strokeWeight ?? 0)}" />`;
    })
    .join('');
}

function renderImageFrames(context: RenderContext): string {
  return context.page.imageFrames
    .map((image) => {
      const [x, y, width, height] = boundsToBox(image.bounds);
      const x2 = x + width;
      const y2 = y + height;
      const label = context.options.showLabels
        ? `<text x="${formatNumber(x + 8)}" y="${formatNumber(y + 18)}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" fill="#38516a">${escapeXml(
            image.fileName
          )}</text>`
        : '';
      return [
        `<g>`,
        `<rect x="${formatNumber(x)}" y="${formatNumber(y)}" width="${formatNumber(width)}" height="${formatNumber(
          height
        )}" fill="#e9f0f7" stroke="#8da0b3" stroke-width="1" />`,
        `<line x1="${formatNumber(x)}" y1="${formatNumber(y)}" x2="${formatNumber(x2)}" y2="${formatNumber(
          y2
        )}" stroke="#8da0b3" stroke-width="1" />`,
        `<line x1="${formatNumber(x2)}" y1="${formatNumber(y)}" x2="${formatNumber(x)}" y2="${formatNumber(
          y2
        )}" stroke="#8da0b3" stroke-width="1" />`,
        label,
        `</g>`
      ].join('');
    })
    .join('');
}

function renderTextFrames(context: RenderContext): string {
  return context.page.textFrames
    .map((frame) => {
      const [x, y, width, height] = boundsToBox(frame.bounds);
      const label = context.options.showLabels
        ? `<text x="${formatNumber(x + 8)}" y="${formatNumber(y + 18)}" font-family="'Iowan Old Style', 'Palatino Linotype', serif" font-size="12" fill="#202020">${escapeXml(
            truncateLabel(frame.content)
          )}</text>`
        : '';
      return [
        `<g>`,
        `<rect x="${formatNumber(x)}" y="${formatNumber(y)}" width="${formatNumber(width)}" height="${formatNumber(
          height
        )}" fill="${escapeXml(resolveColor(frame.fillColor, context))}" fill-opacity="${
          frame.fillColor ? '0.18' : '0.06'
        }" stroke="${escapeXml(resolveColor(frame.fillColor, context, '#3d434a'))}" stroke-width="1" />`,
        label,
        `</g>`
      ].join('');
    })
    .join('');
}

function boundsToBox(
  bounds: GeometricBounds
): [number, number, number, number] {
  const [top, left, bottom, right] = bounds;
  return [left, top, right - left, bottom - top];
}

function resolveColor(
  name: string | undefined,
  context: RenderContext,
  fallback = 'transparent'
): string {
  if (!name) {
    return fallback;
  }
  return context.swatches.get(name) ?? fallback;
}

function cmykToHex(cmyk: readonly [number, number, number, number]): string {
  const c = clamp01(cmyk[0] / 100);
  const m = clamp01(cmyk[1] / 100);
  const y = clamp01(cmyk[2] / 100);
  const k = clamp01(cmyk[3] / 100);
  const red = Math.round(255 * (1 - c) * (1 - k));
  const green = Math.round(255 * (1 - m) * (1 - k));
  const blue = Math.round(255 * (1 - y) * (1 - k));
  return `#${toHex(red)}${toHex(green)}${toHex(blue)}`;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function toHex(value: number): string {
  return value.toString(16).padStart(2, '0');
}

function truncateLabel(value: string, length = 48): string {
  const singleLine = value.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= length) {
    return singleLine;
  }
  return `${singleLine.slice(0, length - 1)}...`;
}

function formatNumber(value: number): string {
  return Number(value.toFixed(4)).toString();
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}
