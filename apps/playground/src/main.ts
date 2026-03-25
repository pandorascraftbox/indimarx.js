import JSZip from 'jszip';
import {
  InDiMarx,
  type CharacterStyleSnapshot,
  type DocumentSnapshot,
  type EmbeddedImageSnapshot,
  type GeometricBounds,
  type GuideSnapshot,
  type PageSnapshot,
  type ParagraphStyleSnapshot,
  type TextFrameSnapshot,
  type TextRunSnapshot
} from '@aik3n/indimarx';

type SwatchSnapshot = DocumentSnapshot['swatches'][number];

interface EditorGrid {
  id: string;
  self: string;
  baselineStart?: number;
  baselineDivision?: number;
  horizontalSpacing?: number;
  verticalSpacing?: number;
  showBaselineGrid?: boolean;
  showDocumentGrid?: boolean;
  snapToBaselineGrid?: boolean;
  snapToDocumentGrid?: boolean;
}

interface EditorTextRun {
  content: string;
  characterStyle?: string;
  fillColor?: string;
  fontFamily?: string;
  fontStyle?: string;
  pointSize?: number;
  leading?: number;
  tracking?: number;
  underline?: boolean;
  kerning?: number;
  baselineShift?: number;
  capitalization?: 'normal' | 'allCaps' | 'smallCaps';
}

interface EditorTextParagraph {
  content: string;
  paragraphStyle?: string;
  runs: EditorTextRun[];
}

interface EditorTextFrame {
  id: string;
  storyId: string;
  bounds: [number, number, number, number];
  fillColor?: string;
  characterStyle?: string;
  paragraphStyle?: string;
  content: string;
  paragraphs: EditorTextParagraph[];
}

interface EditorRectangle {
  id: string;
  bounds: [number, number, number, number];
  fillColor?: string;
  strokeColor?: string;
  strokeWeight?: number;
}

interface EditorImageFrame {
  id: string;
  imageId: string;
  bounds: [number, number, number, number];
  fileName: string;
  mimeType: string;
  data?: Uint8Array;
}

interface EditorPage {
  id: string;
  width: number;
  height: number;
  unit: 'pt';
  guides: GuideSnapshot[];
  textFrames: EditorTextFrame[];
  rectangles: EditorRectangle[];
  imageFrames: EditorImageFrame[];
}

interface EditorDocument {
  id: string;
  unit: 'pt';
  bleed: number;
  grid?: EditorGrid;
  pages: EditorPage[];
  swatches: SwatchSnapshot[];
  characterStyles: CharacterStyleSnapshot[];
  paragraphStyles: ParagraphStyleSnapshot[];
  embeddedImages: EmbeddedImageSnapshot[];
  layers: DocumentSnapshot['layers'];
}

interface SelectionState {
  kind: 'text' | 'rectangle' | 'image';
  itemIndex: number;
  paragraphIndex: number | null;
  runIndex: number | null;
}

interface AppState {
  editor: EditorDocument;
  selection: SelectionState;
  pageIndex: number;
  sourceLabel: string;
  notice?: string;
}

const PLACEHOLDER_PNG = new Uint8Array([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0,
  0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120,
  156, 99, 248, 15, 4, 0, 9, 251, 3, 253, 160, 90, 45, 186, 0, 0, 0, 0, 73, 69,
  78, 68, 174, 66, 96, 130
]);

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Playground root element not found.');
}

void bootstrap(app);

async function bootstrap(root: HTMLDivElement): Promise<void> {
  const snapshotResponse = await fetch('./dist/demo-snapshot.json');
  if (!snapshotResponse.ok) {
    throw new Error(
      'Playground demo assets are missing. Run the playground build first.'
    );
  }

  const snapshot = (await snapshotResponse.json()) as DocumentSnapshot;
  const state: AppState = {
    editor: snapshotToEditor(snapshot),
    selection: {
      kind: 'text',
      itemIndex: 0,
      paragraphIndex: 0,
      runIndex: 0
    },
    pageIndex: 0,
    sourceLabel: 'Demo document',
    notice:
      'Demo loaded. Upload an IDML, move text frames, change copy, and export a fresh package.'
  };

  renderApp(root, state);
}

function renderApp(root: HTMLDivElement, state: AppState): void {
  const snapshot = editorToSnapshot(state.editor);
  root.innerHTML = '';
  root.appendChild(renderPlayground(state, snapshot, root));
}

function renderPlayground(
  state: AppState,
  snapshot: DocumentSnapshot,
  root: HTMLDivElement
): HTMLElement {
  const shell = el('div', 'shell');
  shell.appendChild(renderSidebar(state, snapshot, root));
  shell.appendChild(renderCanvas(state, snapshot, root));
  return shell;
}

function renderSidebar(
  state: AppState,
  snapshot: DocumentSnapshot,
  root: HTMLDivElement
): HTMLElement {
  const sidebar = el('aside', 'sidebar');
  sidebar.innerHTML = `
    <p class="eyebrow">InDiMarx Playground</p>
    <h1 class="title">Playable browser editor for IDML prototypes</h1>
    <p class="lede">Toggle grids, drag text frames, update copy, import an existing IDML package, and export the current document back to IDML without leaving the browser shell.</p>
  `;

  const actions = el('section', 'panel');
  actions.innerHTML = '<h2>Document</h2>';

  const uploadLabel = el('label', 'file-button');
  uploadLabel.textContent = 'Upload IDML';
  const uploadInput = document.createElement('input');
  uploadInput.type = 'file';
  uploadInput.accept = '.idml,application/zip';
  uploadInput.hidden = true;
  uploadInput.addEventListener('change', async () => {
    const file = uploadInput.files?.[0];
    if (!file) {
      return;
    }
    state.notice = 'Importing IDML package...';
    renderApp(root, state);
    try {
      state.editor = await parseIdmlFile(file);
      state.selection = {
        kind: 'text',
        itemIndex: 0,
        paragraphIndex: 0,
        runIndex: 0
      };
      state.pageIndex = 0;
      state.sourceLabel = file.name;
      state.notice = `Imported ${file.name}.`;
    } catch (error) {
      state.notice =
        error instanceof Error
          ? error.message
          : 'Failed to import the selected IDML file.';
    }
    renderApp(root, state);
  });
  uploadLabel.appendChild(uploadInput);
  actions.appendChild(uploadLabel);

  const actionRow = el('div', 'toolbar-row');
  actionRow.appendChild(
    button('Load Demo', () => {
      void bootstrap(root);
    })
  );
  actionRow.appendChild(
    button('Add Text Frame', () => {
      addTextFrame(state);
      renderApp(root, state);
    })
  );
  actionRow.appendChild(
    button('Add Rectangle', () => {
      addRectangle(state);
      renderApp(root, state);
    })
  );
  actionRow.appendChild(
    button('Add Image Slot', () => {
      addImagePlaceholder(state);
      renderApp(root, state);
    })
  );
  const downloadButton = button('Download IDML', () => {
    void downloadCurrentIdml(state, root);
  });
  actionRow.appendChild(downloadButton);
  actions.appendChild(actionRow);

  const sourceInfo = el('p', 'panel-copy');
  sourceInfo.innerHTML = `<strong>Source:</strong> ${escapeHtml(state.sourceLabel)}`;
  actions.appendChild(sourceInfo);
  sidebar.appendChild(actions);

  if (state.notice) {
    const notice = el('section', 'notice');
    notice.textContent = state.notice;
    sidebar.appendChild(notice);
  }

  const stats = el('section', 'stats');
  stats.appendChild(renderStat(String(snapshot.pages.length), 'Pages'));
  stats.appendChild(renderStat(String(countFrames(snapshot)), 'Frames'));
  stats.appendChild(
    renderStat(snapshot.grid?.showDocumentGrid ? 'On' : 'Off', 'Document grid')
  );
  sidebar.appendChild(stats);

  sidebar.appendChild(renderPagePanel(state, root));
  sidebar.appendChild(renderGridPanel(state, root));
  sidebar.appendChild(renderTextPanel(state, root));
  sidebar.appendChild(renderSwatchesPanel(snapshot));

  return sidebar;
}

function renderPagePanel(state: AppState, root: HTMLDivElement): HTMLElement {
  const panel = el('section', 'panel');
  panel.innerHTML = '<h2>Pages</h2>';

  const chips = el('div', 'page-tabs');
  state.editor.pages.forEach((page, index) => {
    const chip = el(
      'button',
      `page-tab button-reset${state.pageIndex === index ? ' is-selected' : ''}`
    );
    chip.type = 'button';
    chip.textContent = `Page ${index + 1}`;
    chip.addEventListener('click', () => {
      state.pageIndex = index;
      state.selection = {
        kind: 'text',
        itemIndex: 0,
        paragraphIndex: 0,
        runIndex: 0
      };
      renderApp(root, state);
    });
    chips.appendChild(chip);
  });
  panel.appendChild(chips);

  const actions = el('div', 'toolbar-row');
  actions.appendChild(
    button('Add Page', () => {
      addPage(state);
      renderApp(root, state);
    })
  );
  panel.appendChild(actions);

  return panel;
}

function renderGridPanel(state: AppState, root: HTMLDivElement): HTMLElement {
  const panel = el('section', 'panel');
  panel.innerHTML = '<h2>Grid</h2>';
  const grid = ensureEditorGrid(state.editor);

  panel.appendChild(
    renderCheckbox(
      'Show document grid',
      grid.showDocumentGrid ?? false,
      (checked) => {
        grid.showDocumentGrid = checked;
        renderApp(root, state);
      }
    )
  );
  panel.appendChild(
    renderCheckbox(
      'Show baseline grid',
      grid.showBaselineGrid ?? false,
      (checked) => {
        grid.showBaselineGrid = checked;
        renderApp(root, state);
      }
    )
  );

  const controls = el('div', 'numeric-grid');
  controls.appendChild(
    renderNumberField(
      'Document grid X',
      grid.horizontalSpacing ?? 28.3465,
      (value) => {
        grid.horizontalSpacing = clampPositive(value);
        renderApp(root, state);
      }
    )
  );
  controls.appendChild(
    renderNumberField(
      'Document grid Y',
      grid.verticalSpacing ?? 28.3465,
      (value) => {
        grid.verticalSpacing = clampPositive(value);
        renderApp(root, state);
      }
    )
  );
  controls.appendChild(
    renderNumberField(
      'Baseline step',
      grid.baselineDivision ?? 14.1732,
      (value) => {
        grid.baselineDivision = clampPositive(value);
        renderApp(root, state);
      }
    )
  );
  panel.appendChild(controls);

  return panel;
}

function renderTextPanel(state: AppState, root: HTMLDivElement): HTMLElement {
  const panel = el('section', 'panel');
  panel.innerHTML = '<h2>Selection</h2>';

  const selection = getCurrentSelection(state);
  if (!selection) {
    const empty = el('div', 'inspector-empty');
    empty.textContent = 'No object selected.';
    panel.appendChild(empty);
    return panel;
  }

  panel.appendChild(renderSelectionTabs(state, root));

  if (selection.kind !== 'text') {
    panel.appendChild(renderBoundsEditor(selection.bounds, state, root));
    panel.appendChild(renderNudgeControls(selection.bounds, state, root));
    const meta = el('p', 'panel-copy');
    if (selection.kind === 'rectangle') {
      meta.innerHTML = `
        <strong>Type:</strong> Rectangle<br />
        <strong>Fill:</strong> ${escapeHtml(selection.rectangle.fillColor ?? 'None')}<br />
        <strong>Stroke:</strong> ${escapeHtml(selection.rectangle.strokeColor ?? 'None')}
      `;
    } else {
      meta.innerHTML = `
        <strong>Type:</strong> Image frame<br />
        <strong>Asset:</strong> ${escapeHtml(selection.image.fileName)}<br />
        <strong>Mime:</strong> ${escapeHtml(selection.image.mimeType)}
      `;
    }
    panel.appendChild(meta);
    return panel;
  }

  const frame = selection.frame;

  const copyField = el('label', 'field');
  copyField.innerHTML = '<span>Text content</span>';
  const textarea = document.createElement('textarea');
  textarea.className = 'textarea';
  textarea.rows = 6;
  textarea.value = frame.content;
  textarea.addEventListener('input', () => {
    updateFrameContent(frame, textarea.value);
    renderApp(root, state);
  });
  copyField.appendChild(textarea);
  panel.appendChild(copyField);

  panel.appendChild(
    renderBoundsEditor(frame.bounds, state, root, () => {
      syncFrameContent(frame);
    })
  );
  panel.appendChild(
    renderNudgeControls(frame.bounds, state, root, () => {
      syncFrameContent(frame);
    })
  );

  const meta = el('p', 'panel-copy');
  meta.innerHTML = `
    <strong>Style:</strong> ${escapeHtml(frame.characterStyle ?? 'Default')}<br />
    <strong>Paragraphs:</strong> ${String(frame.paragraphs.length)}
  `;
  panel.appendChild(meta);

  return panel;
}

function renderSelectionTabs(
  state: AppState,
  root: HTMLDivElement
): HTMLElement {
  const page = state.editor.pages[state.pageIndex];
  const wrap = el('div', 'page-tabs');
  if (!page) {
    return wrap;
  }
  const items: Array<{
    kind: SelectionState['kind'];
    label: string;
    index: number;
  }> = [
    ...page.textFrames.map((_, index) => ({
      kind: 'text' as const,
      label: `Text ${index + 1}`,
      index
    })),
    ...page.rectangles.map((_, index) => ({
      kind: 'rectangle' as const,
      label: `Rect ${index + 1}`,
      index
    })),
    ...page.imageFrames.map((_, index) => ({
      kind: 'image' as const,
      label: `Image ${index + 1}`,
      index
    }))
  ];

  for (const item of items) {
    const chip = el(
      'button',
      `page-tab button-reset${state.selection.kind === item.kind && state.selection.itemIndex === item.index ? ' is-selected' : ''}`
    );
    chip.type = 'button';
    chip.textContent = item.label;
    chip.addEventListener('click', () => {
      state.selection = {
        kind: item.kind,
        itemIndex: item.index,
        paragraphIndex: 0,
        runIndex: 0
      };
      renderApp(root, state);
    });
    wrap.appendChild(chip);
  }

  return wrap;
}

function renderBoundsEditor(
  bounds: [number, number, number, number],
  state: AppState,
  root: HTMLDivElement,
  onCommit?: () => void
): HTMLElement {
  const boundsGrid = el('div', 'numeric-grid');
  const labels: ReadonlyArray<readonly [string, 0 | 1 | 2 | 3]> = [
    ['Top', 0],
    ['Left', 1],
    ['Bottom', 2],
    ['Right', 3]
  ];
  labels.forEach(([label, index]) => {
    boundsGrid.appendChild(
      renderNumberField(label, bounds[index], (value) => {
        bounds[index] = value;
        onCommit?.();
        renderApp(root, state);
      })
    );
  });
  return boundsGrid;
}

function renderNudgeControls(
  bounds: [number, number, number, number],
  state: AppState,
  root: HTMLDivElement,
  onCommit?: () => void
): HTMLElement {
  const nudge = el('div', 'toolbar-row');
  nudge.appendChild(
    button('← 10pt', () => {
      moveBounds(bounds, -10, 0);
      onCommit?.();
      renderApp(root, state);
    })
  );
  nudge.appendChild(
    button('→ 10pt', () => {
      moveBounds(bounds, 10, 0);
      onCommit?.();
      renderApp(root, state);
    })
  );
  nudge.appendChild(
    button('↑ 10pt', () => {
      moveBounds(bounds, 0, -10);
      onCommit?.();
      renderApp(root, state);
    })
  );
  nudge.appendChild(
    button('↓ 10pt', () => {
      moveBounds(bounds, 0, 10);
      onCommit?.();
      renderApp(root, state);
    })
  );
  return nudge;
}

function renderSwatchesPanel(snapshot: DocumentSnapshot): HTMLElement {
  const panel = el('section', 'panel');
  panel.innerHTML = `
    <h2>Swatches</h2>
    <ul>${snapshot.swatches
      .map(
        (swatch) =>
          `<li><span class="swatch" style="background:${mapColor(swatch.name)}"></span>${escapeHtml(swatch.name)}</li>`
      )
      .join('')}</ul>
  `;
  return panel;
}

function renderCanvas(
  state: AppState,
  snapshot: DocumentSnapshot,
  root: HTMLDivElement
): HTMLElement {
  const canvas = el('main', 'canvas');
  const page = snapshot.pages[state.pageIndex];
  const editorPage = state.editor.pages[state.pageIndex];
  const stage = el('section', 'page-card');

  if (!page || !editorPage) {
    const empty = el('div', 'inspector-empty');
    empty.textContent = 'No page available.';
    stage.appendChild(empty);
    canvas.appendChild(stage);
    return canvas;
  }

  const meta = el('div', 'page-meta');
  meta.innerHTML = `<h3>Interactive page preview</h3><span>Page ${state.pageIndex + 1} · ${formatNumber(page.width)} × ${formatNumber(page.height)} pt</span>`;
  stage.appendChild(meta);

  const scale = Math.min(0.42, 880 / Math.max(page.width, 1));
  const surface = el('div', 'page-surface');
  surface.style.width = `${page.width * scale}px`;
  surface.style.height = `${page.height * scale}px`;

  const pageCanvas = el('div', 'editor-page');
  pageCanvas.style.width = `${page.width * scale}px`;
  pageCanvas.style.height = `${page.height * scale}px`;
  surface.appendChild(pageCanvas);

  renderGrid(pageCanvas, snapshot.grid, page, scale);
  renderGuides(pageCanvas, page.guides, page, scale);
  renderRectangles(pageCanvas, state, root, editorPage.rectangles, scale);
  renderImages(pageCanvas, state, root, editorPage.imageFrames, scale);
  renderTextFrames(pageCanvas, state, root, scale);

  stage.appendChild(surface);
  canvas.appendChild(stage);
  return canvas;
}

function renderGrid(
  container: HTMLElement,
  grid: EditorGrid | undefined,
  page: PageSnapshot,
  scale: number
): void {
  if (!grid) {
    return;
  }

  if (grid.showDocumentGrid) {
    const horizontal = clampPositive(grid.horizontalSpacing ?? 28.3465);
    const vertical = clampPositive(grid.verticalSpacing ?? 28.3465);
    for (let x = horizontal; x < page.width; x += horizontal) {
      const line = el('div', 'grid-line vertical');
      line.style.left = `${x * scale}px`;
      container.appendChild(line);
    }
    for (let y = vertical; y < page.height; y += vertical) {
      const line = el('div', 'grid-line horizontal');
      line.style.top = `${y * scale}px`;
      container.appendChild(line);
    }
  }

  if (grid.showBaselineGrid) {
    const baseline = clampPositive(grid.baselineDivision ?? 14.1732);
    for (let y = baseline; y < page.height; y += baseline) {
      const line = el('div', 'baseline-line');
      line.style.top = `${y * scale}px`;
      container.appendChild(line);
    }
  }
}

function renderGuides(
  container: HTMLElement,
  guides: readonly GuideSnapshot[],
  page: PageSnapshot,
  scale: number
): void {
  for (const guide of guides) {
    const line = el(
      'div',
      `guide-line ${guide.orientation === 'horizontal' ? 'horizontal' : 'vertical'}`
    );
    if (guide.orientation === 'horizontal') {
      line.style.top = `${guide.position * scale}px`;
      line.style.width = `${page.width * scale}px`;
    } else {
      line.style.left = `${guide.position * scale}px`;
      line.style.height = `${page.height * scale}px`;
    }
    container.appendChild(line);
  }
}

function renderRectangles(
  container: HTMLElement,
  state: AppState,
  root: HTMLDivElement,
  rectangles: EditorRectangle[],
  scale: number
): void {
  rectangles.forEach((rectangle, index) => {
    const selected =
      state.selection.kind === 'rectangle' &&
      state.selection.itemIndex === index;
    const node = el(
      'button',
      `frame rectangle button-reset${selected ? ' is-selected' : ''}`
    );
    applyBounds(node, rectangle.bounds, scale);
    node.style.background = mapColor(rectangle.fillColor ?? 'Paper', 0.18);
    node.style.borderColor = mapColor(rectangle.strokeColor ?? 'Black', 0.35);
    node.innerHTML = `<div class="frame-label"><strong>Rectangle ${index + 1}</strong><span>${formatNumber(rectangle.bounds[3] - rectangle.bounds[1])} × ${formatNumber(rectangle.bounds[2] - rectangle.bounds[0])} pt</span></div>`;
    node.addEventListener('click', () => {
      state.selection = {
        kind: 'rectangle',
        itemIndex: index,
        paragraphIndex: null,
        runIndex: null
      };
      renderApp(root, state);
    });
    attachGenericFrameInteractions(
      node,
      rectangle.bounds as [number, number, number, number],
      state,
      root,
      scale
    );
    container.appendChild(node);
  });
}

function renderImages(
  container: HTMLElement,
  state: AppState,
  root: HTMLDivElement,
  images: EditorImageFrame[],
  scale: number
): void {
  images.forEach((image, index) => {
    const selected =
      state.selection.kind === 'image' && state.selection.itemIndex === index;
    const node = el(
      'button',
      `frame image button-reset${selected ? ' is-selected' : ''}`
    );
    applyBounds(node, image.bounds, scale);
    node.innerHTML = `<div class="frame-label"><strong>${escapeHtml(image.fileName)}</strong><span>ImageFrame</span></div>`;
    node.addEventListener('click', () => {
      state.selection = {
        kind: 'image',
        itemIndex: index,
        paragraphIndex: null,
        runIndex: null
      };
      renderApp(root, state);
    });
    attachGenericFrameInteractions(
      node,
      image.bounds as [number, number, number, number],
      state,
      root,
      scale
    );
    container.appendChild(node);
  });
}

function renderTextFrames(
  container: HTMLElement,
  state: AppState,
  root: HTMLDivElement,
  scale: number
): void {
  const page = state.editor.pages[state.pageIndex];
  page?.textFrames.forEach((frame, index) => {
    const selected =
      state.selection.kind === 'text' && state.selection.itemIndex === index;
    const node = el(
      'button',
      `frame text button-reset${selected ? ' is-selected' : ''}`
    );
    applyBounds(node, frame.bounds, scale);
    node.style.background = mapColor(
      frame.fillColor ?? 'BrandRed',
      selected ? 0.24 : 0.12
    );
    node.style.borderColor = mapColor(
      frame.fillColor ?? 'BrandRed',
      selected ? 0.82 : 0.4
    );
    node.innerHTML = `
      <div class="frame-label">
        <strong>${escapeHtml(frame.content || 'Empty text frame')}</strong>
        <span>${formatNumber(frame.bounds[3] - frame.bounds[1])} × ${formatNumber(frame.bounds[2] - frame.bounds[0])} pt</span>
      </div>
    `;
    node.addEventListener('click', () => {
      state.selection = {
        kind: 'text',
        itemIndex: index,
        paragraphIndex: 0,
        runIndex: 0
      };
      renderApp(root, state);
    });
    node.addEventListener('pointerdown', (event) => {
      startFrameDrag(event, node, frame, state, root, scale);
    });
    attachResizeHandle(node, frame.bounds, state, root, scale, () => {
      renderApp(root, state);
    });
    container.appendChild(node);
  });
}

function startFrameDrag(
  event: PointerEvent,
  node: HTMLElement,
  frame: EditorTextFrame,
  state: AppState,
  root: HTMLDivElement,
  scale: number
): void {
  if (event.button !== 0) {
    return;
  }
  event.preventDefault();

  const startX = event.clientX;
  const startY = event.clientY;
  const initialBounds = [...frame.bounds] as [number, number, number, number];

  const onMove = (moveEvent: PointerEvent): void => {
    const deltaX = (moveEvent.clientX - startX) / scale;
    const deltaY = (moveEvent.clientY - startY) / scale;
    frame.bounds = snapBounds(state.editor.pages[state.pageIndex], [
      initialBounds[0] + deltaY,
      initialBounds[1] + deltaX,
      initialBounds[2] + deltaY,
      initialBounds[3] + deltaX
    ]);
    applyBounds(node, frame.bounds, scale);
  };

  const onUp = (): void => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    syncFrameContent(frame);
    renderApp(root, state);
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp, { once: true });
}

function attachGenericFrameInteractions(
  node: HTMLElement,
  bounds: [number, number, number, number],
  state: AppState,
  root: HTMLDivElement,
  scale: number
): void {
  node.addEventListener('pointerdown', (event) => {
    if (
      (event.target as HTMLElement | null)?.classList.contains('resize-handle')
    ) {
      return;
    }
    startBoundsDrag(event, node, bounds, state, root, scale);
  });
  attachResizeHandle(node, bounds, state, root, scale, () => {
    renderApp(root, state);
  });
}

function startBoundsDrag(
  event: PointerEvent,
  node: HTMLElement,
  bounds: [number, number, number, number],
  state: AppState,
  root: HTMLDivElement,
  scale: number
): void {
  if (event.button !== 0) {
    return;
  }
  event.preventDefault();
  const startX = event.clientX;
  const startY = event.clientY;
  const initial = [...bounds] as [number, number, number, number];

  const onMove = (moveEvent: PointerEvent): void => {
    const deltaX = (moveEvent.clientX - startX) / scale;
    const deltaY = (moveEvent.clientY - startY) / scale;
    const snapped = snapBounds(state.editor.pages[state.pageIndex], [
      initial[0] + deltaY,
      initial[1] + deltaX,
      initial[2] + deltaY,
      initial[3] + deltaX
    ]);
    bounds[0] = snapped[0];
    bounds[1] = snapped[1];
    bounds[2] = snapped[2];
    bounds[3] = snapped[3];
    applyBounds(node, bounds, scale);
  };

  const onUp = (): void => {
    window.removeEventListener('pointermove', onMove);
    renderApp(root, state);
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp, { once: true });
}

function attachResizeHandle(
  node: HTMLElement,
  bounds: [number, number, number, number],
  state: AppState,
  root: HTMLDivElement,
  scale: number,
  onCommit: () => void
): void {
  const handle = el('button', 'resize-handle button-reset');
  handle.type = 'button';
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startY = event.clientY;
    const initial = [...bounds] as [number, number, number, number];

    const onMove = (moveEvent: PointerEvent): void => {
      const deltaX = (moveEvent.clientX - startX) / scale;
      const deltaY = (moveEvent.clientY - startY) / scale;
      const snapped = snapBounds(state.editor.pages[state.pageIndex], [
        initial[0],
        initial[1],
        Math.max(initial[0] + 12, initial[2] + deltaY),
        Math.max(initial[1] + 12, initial[3] + deltaX)
      ]);
      bounds[2] = snapped[2];
      bounds[3] = snapped[3];
      applyBounds(node, bounds, scale);
    };

    const onUp = (): void => {
      window.removeEventListener('pointermove', onMove);
      onCommit();
      renderApp(root, state);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  });
  node.appendChild(handle);
}

function renderCheckbox(
  label: string,
  checked: boolean,
  onChange: (checked: boolean) => void
): HTMLElement {
  const wrapper = el('label', 'checkbox');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = checked;
  input.addEventListener('change', () => {
    onChange(input.checked);
  });
  const span = document.createElement('span');
  span.textContent = label;
  wrapper.appendChild(input);
  wrapper.appendChild(span);
  return wrapper;
}

function renderNumberField(
  label: string,
  value: number,
  onChange: (value: number) => void
): HTMLElement {
  const field = el('label', 'field');
  field.innerHTML = `<span>${escapeHtml(label)}</span>`;
  const input = document.createElement('input');
  input.type = 'number';
  input.className = 'input';
  input.value = String(Number.isFinite(value) ? Number(value.toFixed(2)) : 0);
  input.addEventListener('change', () => {
    onChange(Number(input.value));
  });
  field.appendChild(input);
  return field;
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const node = el('button', 'action-button');
  node.type = 'button';
  node.textContent = label;
  node.addEventListener('click', onClick);
  return node;
}

function renderStat(value: string, label: string): HTMLElement {
  const stat = el('div', 'stat');
  stat.innerHTML = `<strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span>`;
  return stat;
}

function addTextFrame(state: AppState): void {
  const page = state.editor.pages[state.pageIndex];
  if (!page) {
    return;
  }
  const index = page.textFrames.length + 1;
  const frame: EditorTextFrame = {
    id: `playground-text-frame-${index}`,
    storyId: `playground-story-${index}`,
    bounds: [36, 36, 144, 240],
    content: `New text frame ${index}`,
    paragraphs: [
      {
        content: `New text frame ${index}`,
        runs: [{ content: `New text frame ${index}` }]
      }
    ]
  };
  page.textFrames.push(frame);
  state.selection = {
    kind: 'text',
    itemIndex: page.textFrames.length - 1,
    paragraphIndex: 0,
    runIndex: 0
  };
  state.notice = 'Added a new text frame.';
}

function addPage(state: AppState): void {
  const reference =
    state.editor.pages[state.pageIndex] ?? state.editor.pages[0];
  const nextPage: EditorPage = {
    id: `playground-page-${state.editor.pages.length + 1}`,
    width: reference?.width ?? 595.2756,
    height: reference?.height ?? 841.8898,
    unit: 'pt',
    guides: [],
    textFrames: [],
    rectangles: [],
    imageFrames: []
  };
  state.editor.pages.push(nextPage);
  state.pageIndex = state.editor.pages.length - 1;
  state.selection = {
    kind: 'text',
    itemIndex: 0,
    paragraphIndex: 0,
    runIndex: 0
  };
  state.notice = `Added page ${state.pageIndex + 1}.`;
}

function addRectangle(state: AppState): void {
  const page = state.editor.pages[state.pageIndex];
  if (!page) {
    return;
  }
  page.rectangles.push({
    id: `playground-rectangle-${page.rectangles.length + 1}`,
    bounds: [72, 72, 180, 216],
    fillColor: 'BrandBlue',
    strokeColor: 'Black',
    strokeWeight: 1
  });
  state.notice = 'Added a rectangle.';
}

function addImagePlaceholder(state: AppState): void {
  const page = state.editor.pages[state.pageIndex];
  if (!page) {
    return;
  }
  page.imageFrames.push({
    id: `playground-image-frame-${page.imageFrames.length + 1}`,
    imageId: `playground-image-${page.imageFrames.length + 1}`,
    bounds: [96, 260, 220, 400],
    fileName: `image-${page.imageFrames.length + 1}.png`,
    mimeType: 'image/png'
  });
  state.notice = 'Added an image placeholder.';
}

async function downloadCurrentIdml(
  state: AppState,
  root: HTMLDivElement
): Promise<void> {
  state.notice = 'Building IDML package...';
  renderApp(root, state);
  try {
    const doc = buildDocumentFromEditor(state.editor);
    const buffer = await doc.save();
    const blobBytes = new Uint8Array(Array.from(buffer));
    const blob = new Blob([blobBytes], {
      type: 'application/vnd.adobe.indesign-idml-package'
    });
    const fileName = state.sourceLabel.toLowerCase().endsWith('.idml')
      ? state.sourceLabel.replace(/\.idml$/i, '-edited.idml')
      : 'indimarx-playground-export.idml';
    downloadBlob(blob, fileName);
    state.notice = `Exported ${fileName}.`;
  } catch (error) {
    state.notice =
      error instanceof Error
        ? error.message
        : 'Failed to export the current document.';
  }
  renderApp(root, state);
}

function buildDocumentFromEditor(editor: EditorDocument): InDiMarx {
  const doc = new InDiMarx({ unit: 'pt', bleed: editor.bleed });

  for (const swatch of editor.swatches) {
    if (['Black', 'Paper', 'None', 'Registration'].includes(swatch.name)) {
      continue;
    }
    doc.addSwatch(swatch.name, swatch.cmyk);
  }

  for (const style of editor.characterStyles) {
    if (style.name === '[No character style]') {
      continue;
    }
    doc.addCharacterStyle(style.name, {
      ...(style.basedOn ? { basedOn: style.basedOn } : {}),
      ...(style.fillColor ? { fillColor: style.fillColor } : {}),
      ...(style.fontFamily ? { fontFamily: style.fontFamily } : {}),
      ...(style.fontStyle ? { fontStyle: style.fontStyle } : {}),
      ...(typeof style.pointSize === 'number'
        ? { pointSize: style.pointSize }
        : {}),
      ...(typeof style.leading === 'number' ? { leading: style.leading } : {}),
      ...(typeof style.tracking === 'number'
        ? { tracking: style.tracking }
        : {}),
      ...(typeof style.underline === 'boolean'
        ? { underline: style.underline }
        : {})
    });
  }

  for (const style of editor.paragraphStyles) {
    if (
      style.name === '$ID/NormalParagraphStyle' ||
      style.name === 'NormalParagraphStyle'
    ) {
      continue;
    }
    doc.addParagraphStyle(style.name, {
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
    });
  }

  if (editor.grid) {
    doc.setDocumentGrid({
      ...(typeof editor.grid.baselineStart === 'number'
        ? { baselineStart: editor.grid.baselineStart }
        : {}),
      ...(typeof editor.grid.baselineDivision === 'number'
        ? { baselineDivision: editor.grid.baselineDivision }
        : {}),
      ...(typeof editor.grid.horizontalSpacing === 'number'
        ? { horizontalSpacing: editor.grid.horizontalSpacing }
        : {}),
      ...(typeof editor.grid.verticalSpacing === 'number'
        ? { verticalSpacing: editor.grid.verticalSpacing }
        : {}),
      ...(typeof editor.grid.showBaselineGrid === 'boolean'
        ? { showBaselineGrid: editor.grid.showBaselineGrid }
        : {}),
      ...(typeof editor.grid.showDocumentGrid === 'boolean'
        ? { showDocumentGrid: editor.grid.showDocumentGrid }
        : {}),
      ...(typeof editor.grid.snapToBaselineGrid === 'boolean'
        ? { snapToBaselineGrid: editor.grid.snapToBaselineGrid }
        : {}),
      ...(typeof editor.grid.snapToDocumentGrid === 'boolean'
        ? { snapToDocumentGrid: editor.grid.snapToDocumentGrid }
        : {})
    });
  }

  editor.pages.forEach((page) => {
    const builder = doc.addPage(page.width, page.height);
    page.guides.forEach((guide) => {
      builder.addGuide({
        orientation: guide.orientation,
        position: guide.position,
        ...(guide.name ? { name: guide.name } : {}),
        ...(typeof guide.locked === 'boolean' ? { locked: guide.locked } : {}),
        ...(typeof guide.visible === 'boolean'
          ? { visible: guide.visible }
          : {})
      });
    });
    page.textFrames.forEach((frame) => {
      builder.addTextFrame({
        bounds: frame.bounds,
        ...(frame.fillColor ? { fillColor: frame.fillColor } : {}),
        ...(frame.characterStyle
          ? { characterStyle: frame.characterStyle }
          : {}),
        ...(frame.paragraphStyle
          ? { paragraphStyle: frame.paragraphStyle }
          : {}),
        paragraphs: frame.paragraphs.map((paragraph) => ({
          ...(paragraph.paragraphStyle
            ? { paragraphStyle: paragraph.paragraphStyle }
            : {}),
          runs: paragraph.runs.map((run) => ({
            content: run.content,
            ...(run.characterStyle
              ? { characterStyle: run.characterStyle }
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
      });
    });
    page.rectangles.forEach((rectangle) => {
      builder.addRectangle({
        bounds: rectangle.bounds,
        ...(rectangle.fillColor ? { fillColor: rectangle.fillColor } : {}),
        ...(rectangle.strokeColor
          ? { strokeColor: rectangle.strokeColor }
          : {}),
        ...(typeof rectangle.strokeWeight === 'number'
          ? { strokeWeight: rectangle.strokeWeight }
          : {})
      });
    });
    page.imageFrames.forEach((image) => {
      builder.addImageFrame({
        bounds: image.bounds,
        data: image.data ?? PLACEHOLDER_PNG,
        fileName: image.fileName,
        mimeType: image.mimeType
      });
    });
  });

  return doc;
}

async function parseIdmlFile(file: File): Promise<EditorDocument> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const designmap = await readZipText(zip, 'designmap.xml');
  const designmapDoc = parseXml(designmap, 'designmap.xml');

  const graphicPath =
    findPackagePath(designmapDoc, 'Graphic') ?? 'Resources/Graphic.xml';
  const preferencesPath =
    findPackagePath(designmapDoc, 'Preferences') ?? 'Resources/Preferences.xml';
  const stylesPath =
    findPackagePath(designmapDoc, 'Styles') ?? 'Resources/Styles.xml';
  const spreadPaths = findPackagePaths(designmapDoc, 'Spread');
  const storyPaths = findPackagePaths(designmapDoc, 'Story');

  const [graphicXml, preferencesXml, stylesXml] = await Promise.all([
    readZipText(zip, graphicPath),
    readZipText(zip, preferencesPath).catch(() => undefined),
    readZipText(zip, stylesPath).catch(() => undefined)
  ]);

  const styleMaps = stylesXml ? parseStylesXml(stylesXml) : emptyStyleMaps();
  const swatches = parseGraphicXml(graphicXml);
  const preferences = preferencesXml
    ? parsePreferencesXml(preferencesXml)
    : { bleed: 0, grid: undefined };
  const stories = await parseStoryFiles(zip, storyPaths, styleMaps);
  const pages =
    spreadPaths.length > 0
      ? await Promise.all(
          spreadPaths.map((spreadPath) =>
            parsePage(zip, spreadPath, stories, styleMaps)
          )
        )
      : [];

  return {
    id:
      getXmlAttribute(designmapDoc.documentElement, 'Self') ??
      'ImportedDocument',
    unit: 'pt',
    bleed: preferences.bleed,
    ...(preferences.grid ? { grid: preferences.grid } : {}),
    pages,
    swatches,
    characterStyles: styleMaps.characterStyles,
    paragraphStyles: styleMaps.paragraphStyles,
    embeddedImages: [],
    layers: []
  };
}

async function parseStoryFiles(
  zip: JSZip,
  storyPaths: readonly string[],
  styleMaps: ReturnType<typeof parseStylesXml>
): Promise<
  Map<
    string,
    Pick<
      EditorTextFrame,
      'content' | 'paragraphs' | 'characterStyle' | 'paragraphStyle'
    >
  >
> {
  const stories = new Map<
    string,
    Pick<
      EditorTextFrame,
      'content' | 'paragraphs' | 'characterStyle' | 'paragraphStyle'
    >
  >();

  for (const path of storyPaths) {
    const xml = await readZipText(zip, path);
    const doc = parseXml(xml, path);
    const storyElement =
      firstChildByLocalName(doc.documentElement, 'Story') ??
      doc.documentElement;
    const storySelf = getXmlAttribute(storyElement, 'Self') ?? path;
    const paragraphs = directChildrenByLocalName(
      storyElement,
      'ParagraphStyleRange'
    ).map((paragraphNode) => {
      const runs = directChildrenByLocalName(
        paragraphNode,
        'CharacterStyleRange'
      ).map((runNode) => {
        const content = directChildrenByLocalName(runNode, 'Content')
          .map((node) => node.textContent ?? '')
          .join('');
        return {
          content,
          ...(resolveStyleName(
            styleMaps.characterBySelf,
            getXmlAttribute(runNode, 'AppliedCharacterStyle')
          )
            ? {
                characterStyle: resolveStyleName(
                  styleMaps.characterBySelf,
                  getXmlAttribute(runNode, 'AppliedCharacterStyle')
                )
              }
            : {}),
          ...(getXmlAttribute(runNode, 'FillColor')
            ? { fillColor: getXmlAttribute(runNode, 'FillColor') ?? undefined }
            : {}),
          ...(getXmlAttribute(runNode, 'AppliedFont')
            ? {
                fontFamily: getXmlAttribute(runNode, 'AppliedFont') ?? undefined
              }
            : {}),
          ...(getXmlAttribute(runNode, 'FontStyle')
            ? { fontStyle: getXmlAttribute(runNode, 'FontStyle') ?? undefined }
            : {}),
          ...(parseNumberAttribute(runNode, 'PointSize') !== undefined
            ? { pointSize: parseNumberAttribute(runNode, 'PointSize') }
            : {}),
          ...(parseNumberAttribute(runNode, 'Leading') !== undefined
            ? { leading: parseNumberAttribute(runNode, 'Leading') }
            : {}),
          ...(parseNumberAttribute(runNode, 'Tracking') !== undefined
            ? { tracking: parseNumberAttribute(runNode, 'Tracking') }
            : {}),
          ...(parseNumberAttribute(runNode, 'KerningValue') !== undefined
            ? { kerning: parseNumberAttribute(runNode, 'KerningValue') }
            : {}),
          ...(parseNumberAttribute(runNode, 'BaselineShift') !== undefined
            ? { baselineShift: parseNumberAttribute(runNode, 'BaselineShift') }
            : {}),
          ...(parseCapitalization(getXmlAttribute(runNode, 'Capitalization'))
            ? {
                capitalization: parseCapitalization(
                  getXmlAttribute(runNode, 'Capitalization')
                )
              }
            : {}),
          ...(parseBooleanAttribute(runNode, 'Underline') !== undefined
            ? { underline: parseBooleanAttribute(runNode, 'Underline') }
            : {})
        } satisfies EditorTextRun;
      });
      const content = runs.map((run) => run.content).join('');
      return {
        content,
        ...(resolveStyleName(
          styleMaps.paragraphBySelf,
          getXmlAttribute(paragraphNode, 'AppliedParagraphStyle')
        )
          ? {
              paragraphStyle: resolveStyleName(
                styleMaps.paragraphBySelf,
                getXmlAttribute(paragraphNode, 'AppliedParagraphStyle')
              )
            }
          : {}),
        runs: runs.length > 0 ? runs : [{ content }]
      } satisfies EditorTextParagraph;
    });

    const content = paragraphs.map((paragraph) => paragraph.content).join('\n');
    stories.set(storySelf, {
      content,
      paragraphs,
      ...(paragraphs[0]?.runs[0]?.characterStyle
        ? { characterStyle: paragraphs[0].runs[0].characterStyle }
        : {}),
      ...(paragraphs[0]?.paragraphStyle
        ? { paragraphStyle: paragraphs[0].paragraphStyle }
        : {})
    });
  }

  return stories;
}

async function parsePage(
  zip: JSZip,
  spreadPath: string | undefined,
  stories: Map<
    string,
    Pick<
      EditorTextFrame,
      'content' | 'paragraphs' | 'characterStyle' | 'paragraphStyle'
    >
  >,
  _styleMaps: ReturnType<typeof parseStylesXml>
): Promise<EditorPage> {
  if (!spreadPath) {
    throw new Error('The uploaded IDML package does not reference a spread.');
  }

  const xml = await readZipText(zip, spreadPath);
  const doc = parseXml(xml, spreadPath);
  const spread =
    firstChildByLocalName(doc.documentElement, 'Spread') ?? doc.documentElement;
  const pageNode = firstChildByLocalName(spread, 'Page');
  if (!pageNode) {
    throw new Error('The uploaded spread does not contain a page.');
  }

  const pageBounds = parseBounds(getXmlAttribute(pageNode, 'GeometricBounds'));
  const width = (pageBounds[3] ?? 0) - (pageBounds[1] ?? 0);
  const height = (pageBounds[2] ?? 0) - (pageBounds[0] ?? 0);
  const textFrames = directChildrenByLocalName(spread, 'TextFrame').map(
    (frameNode, index) => {
      const story = stories.get(
        getXmlAttribute(frameNode, 'ParentStory') ?? ''
      );
      const bounds = parseFrameBounds(frameNode);
      const paragraphs = story?.paragraphs?.map((paragraph) => ({
        content: paragraph.content,
        ...(paragraph.paragraphStyle
          ? { paragraphStyle: paragraph.paragraphStyle }
          : {}),
        runs: paragraph.runs.map((run) => ({ ...run }))
      })) ?? [{ content: '', runs: [{ content: '' }] }];
      return {
        id: getXmlAttribute(frameNode, 'Self') ?? `ImportedFrame${index + 1}`,
        storyId:
          getXmlAttribute(frameNode, 'ParentStory') ??
          `ImportedStory${index + 1}`,
        bounds,
        ...(getXmlAttribute(frameNode, 'FillColor')
          ? { fillColor: getXmlAttribute(frameNode, 'FillColor') ?? undefined }
          : {}),
        ...(story?.characterStyle
          ? { characterStyle: story.characterStyle }
          : {}),
        ...(story?.paragraphStyle
          ? { paragraphStyle: story.paragraphStyle }
          : {}),
        content: story?.content ?? '',
        paragraphs
      } satisfies EditorTextFrame;
    }
  );

  const rectangles = directChildrenByLocalName(spread, 'Rectangle').map(
    (shapeNode, index) => ({
      id: getXmlAttribute(shapeNode, 'Self') ?? `ImportedRectangle${index + 1}`,
      bounds: parseFrameBounds(shapeNode),
      ...(getXmlAttribute(shapeNode, 'FillColor')
        ? { fillColor: getXmlAttribute(shapeNode, 'FillColor') ?? undefined }
        : {}),
      ...(getXmlAttribute(shapeNode, 'StrokeColor')
        ? {
            strokeColor: getXmlAttribute(shapeNode, 'StrokeColor') ?? undefined
          }
        : {}),
      ...(parseNumberAttribute(shapeNode, 'StrokeWeight') !== undefined
        ? { strokeWeight: parseNumberAttribute(shapeNode, 'StrokeWeight') }
        : {})
    })
  );

  const imageFrames = await Promise.all(
    directChildrenByLocalName(spread, 'ImageFrame').map(
      async (shapeNode, index) => {
        const linkNode = firstChildByLocalName(shapeNode, 'Link');
        return {
          id:
            getXmlAttribute(shapeNode, 'Self') ??
            `ImportedImageFrame${index + 1}`,
          imageId: linkNode
            ? (getXmlAttribute(linkNode, 'Self') ?? `ImportedImage${index + 1}`)
            : `ImportedImage${index + 1}`,
          bounds: parseFrameBounds(shapeNode),
          fileName: linkNode
            ? (getXmlAttribute(linkNode, 'Name') ?? `Image ${index + 1}`)
            : `Image ${index + 1}`,
          mimeType: linkNode
            ? (getXmlAttribute(linkNode, 'MimeType') ??
              'application/octet-stream')
            : 'application/octet-stream',
          ...(linkNode && getXmlAttribute(linkNode, 'src')
            ? {
                data: await readZipBinary(
                  zip,
                  getXmlAttribute(linkNode, 'src') as string
                ).catch(() => undefined)
              }
            : {})
        } satisfies EditorImageFrame;
      }
    )
  );

  const guides = directChildrenByLocalName(
    firstChildByLocalName(spread, 'Guides') ?? spread,
    'Guide'
  ).map((guideNode, index) => ({
    id: getXmlAttribute(guideNode, 'Self') ?? `ImportedGuide${index + 1}`,
    self: getXmlAttribute(guideNode, 'Self') ?? `ImportedGuide${index + 1}`,
    orientation: (getXmlAttribute(guideNode, 'Orientation')?.toLowerCase() ===
    'horizontal'
      ? 'horizontal'
      : 'vertical') as GuideSnapshot['orientation'],
    position: parseNumberAttribute(guideNode, 'Location') ?? 0,
    ...(getXmlAttribute(guideNode, 'Name')
      ? { name: getXmlAttribute(guideNode, 'Name') ?? undefined }
      : {}),
    ...(parseBooleanAttribute(guideNode, 'Locked') !== undefined
      ? { locked: parseBooleanAttribute(guideNode, 'Locked') }
      : {}),
    ...(parseBooleanAttribute(guideNode, 'Visible') !== undefined
      ? { visible: parseBooleanAttribute(guideNode, 'Visible') }
      : {})
  }));

  return {
    id: getXmlAttribute(pageNode, 'Self') ?? 'ImportedPage',
    width,
    height,
    unit: 'pt',
    guides,
    textFrames,
    rectangles,
    imageFrames
  };
}

function parseGraphicXml(xml: string): SwatchSnapshot[] {
  const doc = parseXml(xml, 'Graphic.xml');
  return elementsByLocalName(doc.documentElement, 'Color').map(
    (colorNode, index) => ({
      id: getXmlAttribute(colorNode, 'Self') ?? `ImportedColor${index + 1}`,
      name: getXmlAttribute(colorNode, 'Name') ?? `Color ${index + 1}`,
      cmyk: parseCmyk(getXmlAttribute(colorNode, 'ColorValue'))
    })
  );
}

function parsePreferencesXml(xml: string): {
  bleed: number;
  grid?: EditorGrid;
} {
  const doc = parseXml(xml, 'Preferences.xml');
  const preferences = firstChildByLocalName(doc.documentElement, 'Preferences');
  const gridNode = firstChildByLocalName(
    doc.documentElement,
    'GridPreferences'
  );
  const bleed = preferences
    ? (parseNumberAttribute(preferences, 'DocumentBleedTopOffset') ?? 0)
    : 0;
  if (!gridNode) {
    return { bleed };
  }
  return {
    bleed,
    grid: {
      id: 'ImportedGrid',
      self: 'ImportedGrid',
      ...(parseNumberAttribute(gridNode, 'BaselineGridStart') !== undefined
        ? { baselineStart: parseNumberAttribute(gridNode, 'BaselineGridStart') }
        : {}),
      ...(parseNumberAttribute(gridNode, 'BaselineGridIncrement') !== undefined
        ? {
            baselineDivision: parseNumberAttribute(
              gridNode,
              'BaselineGridIncrement'
            )
          }
        : {}),
      ...(parseNumberAttribute(gridNode, 'DocumentGridHorizontalSpacing') !==
      undefined
        ? {
            horizontalSpacing: parseNumberAttribute(
              gridNode,
              'DocumentGridHorizontalSpacing'
            )
          }
        : {}),
      ...(parseNumberAttribute(gridNode, 'DocumentGridVerticalSpacing') !==
      undefined
        ? {
            verticalSpacing: parseNumberAttribute(
              gridNode,
              'DocumentGridVerticalSpacing'
            )
          }
        : {}),
      ...(parseBooleanAttribute(gridNode, 'ShowBaselineGrid') !== undefined
        ? {
            showBaselineGrid: parseBooleanAttribute(
              gridNode,
              'ShowBaselineGrid'
            )
          }
        : {}),
      ...(parseBooleanAttribute(gridNode, 'ShowDocumentGrid') !== undefined
        ? {
            showDocumentGrid: parseBooleanAttribute(
              gridNode,
              'ShowDocumentGrid'
            )
          }
        : {}),
      ...(parseBooleanAttribute(gridNode, 'SnapToBaselineGrid') !== undefined
        ? {
            snapToBaselineGrid: parseBooleanAttribute(
              gridNode,
              'SnapToBaselineGrid'
            )
          }
        : {}),
      ...(parseBooleanAttribute(gridNode, 'SnapToDocumentGrid') !== undefined
        ? {
            snapToDocumentGrid: parseBooleanAttribute(
              gridNode,
              'SnapToDocumentGrid'
            )
          }
        : {})
    }
  };
}

function parseStylesXml(xml: string): {
  characterStyles: CharacterStyleSnapshot[];
  paragraphStyles: ParagraphStyleSnapshot[];
  characterBySelf: Map<string, string>;
  paragraphBySelf: Map<string, string>;
} {
  const doc = parseXml(xml, 'Styles.xml');
  const characterStyles = elementsByLocalName(
    doc.documentElement,
    'CharacterStyle'
  ).map((styleNode, index) => ({
    id:
      getXmlAttribute(styleNode, 'Self') ??
      `ImportedCharacterStyle${index + 1}`,
    self:
      getXmlAttribute(styleNode, 'Self') ??
      `ImportedCharacterStyle${index + 1}`,
    name: getXmlAttribute(styleNode, 'Name') ?? `CharacterStyle ${index + 1}`,
    ...(getXmlAttribute(styleNode, 'BasedOn')
      ? { basedOn: getXmlAttribute(styleNode, 'BasedOn') ?? undefined }
      : {}),
    ...(getXmlAttribute(styleNode, 'FillColor')
      ? { fillColor: getXmlAttribute(styleNode, 'FillColor') ?? undefined }
      : {}),
    ...(getXmlAttribute(styleNode, 'AppliedFont')
      ? { fontFamily: getXmlAttribute(styleNode, 'AppliedFont') ?? undefined }
      : {}),
    ...(getXmlAttribute(styleNode, 'FontStyle')
      ? { fontStyle: getXmlAttribute(styleNode, 'FontStyle') ?? undefined }
      : {}),
    ...(parseNumberAttribute(styleNode, 'PointSize') !== undefined
      ? { pointSize: parseNumberAttribute(styleNode, 'PointSize') }
      : {}),
    ...(parseNumberAttribute(styleNode, 'Leading') !== undefined
      ? { leading: parseNumberAttribute(styleNode, 'Leading') }
      : {}),
    ...(parseNumberAttribute(styleNode, 'Tracking') !== undefined
      ? { tracking: parseNumberAttribute(styleNode, 'Tracking') }
      : {}),
    ...(parseBooleanAttribute(styleNode, 'Underline') !== undefined
      ? { underline: parseBooleanAttribute(styleNode, 'Underline') }
      : {})
  }));
  const paragraphStyles = elementsByLocalName(
    doc.documentElement,
    'ParagraphStyle'
  ).map((styleNode, index) => ({
    id:
      getXmlAttribute(styleNode, 'Self') ??
      `ImportedParagraphStyle${index + 1}`,
    self:
      getXmlAttribute(styleNode, 'Self') ??
      `ImportedParagraphStyle${index + 1}`,
    name: getXmlAttribute(styleNode, 'Name') ?? `ParagraphStyle ${index + 1}`,
    ...(getXmlAttribute(styleNode, 'BasedOn')
      ? { basedOn: getXmlAttribute(styleNode, 'BasedOn') ?? undefined }
      : {}),
    ...(getXmlAttribute(styleNode, 'FillColor')
      ? { fillColor: getXmlAttribute(styleNode, 'FillColor') ?? undefined }
      : {}),
    ...(parseNumberAttribute(styleNode, 'FirstLineIndent') !== undefined
      ? { firstLineIndent: parseNumberAttribute(styleNode, 'FirstLineIndent') }
      : {}),
    ...(parseJustification(getXmlAttribute(styleNode, 'Justification'))
      ? {
          justification: parseJustification(
            getXmlAttribute(styleNode, 'Justification')
          )
        }
      : {}),
    ...(parseNumberAttribute(styleNode, 'LeftIndent') !== undefined
      ? { leftIndent: parseNumberAttribute(styleNode, 'LeftIndent') }
      : {}),
    ...(parseNumberAttribute(styleNode, 'RightIndent') !== undefined
      ? { rightIndent: parseNumberAttribute(styleNode, 'RightIndent') }
      : {}),
    ...(parseNumberAttribute(styleNode, 'SpaceBefore') !== undefined
      ? { spaceBefore: parseNumberAttribute(styleNode, 'SpaceBefore') }
      : {}),
    ...(parseNumberAttribute(styleNode, 'SpaceAfter') !== undefined
      ? { spaceAfter: parseNumberAttribute(styleNode, 'SpaceAfter') }
      : {})
  }));

  const characterBySelf = new Map(
    characterStyles.map((style) => [style.self, style.name])
  );
  const paragraphBySelf = new Map(
    paragraphStyles.map((style) => [style.self, style.name])
  );

  return { characterStyles, paragraphStyles, characterBySelf, paragraphBySelf };
}

function emptyStyleMaps(): ReturnType<typeof parseStylesXml> {
  return {
    characterStyles: [],
    paragraphStyles: [],
    characterBySelf: new Map(),
    paragraphBySelf: new Map()
  };
}

function snapshotToEditor(snapshot: DocumentSnapshot): EditorDocument {
  const characterBySelf = new Map(
    snapshot.characterStyles.map((style) => [style.self, style.name])
  );
  const paragraphBySelf = new Map(
    snapshot.paragraphStyles.map((style) => [style.self, style.name])
  );
  return {
    id: snapshot.id,
    unit: 'pt',
    bleed: snapshot.bleed,
    ...(snapshot.grid ? { grid: { ...snapshot.grid } } : {}),
    pages: snapshot.pages.map((page) => ({
      id: page.id,
      width: page.width,
      height: page.height,
      unit: 'pt',
      guides: page.guides.map((guide) => ({ ...guide })),
      textFrames: page.textFrames.map((frame) => ({
        id: frame.id,
        storyId: frame.storyId,
        bounds: [...frame.bounds] as [number, number, number, number],
        ...(frame.fillColor ? { fillColor: frame.fillColor } : {}),
        ...(frame.characterStyle
          ? {
              characterStyle:
                characterBySelf.get(frame.characterStyle) ??
                frame.characterStyle
            }
          : {}),
        ...(frame.paragraphStyle
          ? {
              paragraphStyle:
                paragraphBySelf.get(frame.paragraphStyle) ??
                frame.paragraphStyle
            }
          : {}),
        content: frame.content,
        paragraphs: normalizeParagraphs(frame, characterBySelf, paragraphBySelf)
      })),
      rectangles: page.rectangles.map((rectangle) => ({
        ...rectangle,
        bounds: [...rectangle.bounds] as [number, number, number, number]
      })),
      imageFrames: page.imageFrames.map((image) => ({
        ...image,
        bounds: [...image.bounds] as [number, number, number, number],
        ...(findEmbeddedImage(snapshot.embeddedImages, image.imageId)?.data
          ? {
              data: findEmbeddedImage(snapshot.embeddedImages, image.imageId)
                ?.data
            }
          : {})
      }))
    })),
    swatches: snapshot.swatches.map((swatch) => ({ ...swatch })),
    characterStyles: snapshot.characterStyles.map((style) => ({
      ...style,
      basedOn: style.basedOn
        ? (characterBySelf.get(style.basedOn) ?? style.basedOn)
        : undefined
    })),
    paragraphStyles: snapshot.paragraphStyles.map((style) => ({
      ...style,
      basedOn: style.basedOn
        ? (paragraphBySelf.get(style.basedOn) ?? style.basedOn)
        : undefined
    })),
    embeddedImages: snapshot.embeddedImages.map((image) => ({ ...image })),
    layers: snapshot.layers.map((layer) => ({ ...layer }))
  };
}

function normalizeParagraphs(
  frame: TextFrameSnapshot,
  characterBySelf: Map<string, string>,
  paragraphBySelf: Map<string, string>
): EditorTextParagraph[] {
  if (frame.paragraphs && frame.paragraphs.length > 0) {
    return frame.paragraphs.map((paragraph) => ({
      content: paragraph.content,
      ...(paragraph.paragraphStyle
        ? {
            paragraphStyle:
              paragraphBySelf.get(paragraph.paragraphStyle) ??
              paragraph.paragraphStyle
          }
        : {}),
      runs: paragraph.runs.map((run) => ({
        content: run.content,
        ...(run.characterStyle
          ? {
              characterStyle:
                characterBySelf.get(run.characterStyle) ?? run.characterStyle
            }
          : {}),
        ...(run.fillColor ? { fillColor: run.fillColor } : {}),
        ...(run.fontFamily ? { fontFamily: run.fontFamily } : {}),
        ...(run.fontStyle ? { fontStyle: run.fontStyle } : {}),
        ...(typeof run.pointSize === 'number'
          ? { pointSize: run.pointSize }
          : {}),
        ...(typeof run.leading === 'number' ? { leading: run.leading } : {}),
        ...(typeof run.tracking === 'number' ? { tracking: run.tracking } : {}),
        ...(typeof run.underline === 'boolean'
          ? { underline: run.underline }
          : {}),
        ...(typeof run.kerning === 'number' ? { kerning: run.kerning } : {}),
        ...(typeof run.baselineShift === 'number'
          ? { baselineShift: run.baselineShift }
          : {}),
        ...(run.capitalization ? { capitalization: run.capitalization } : {})
      }))
    }));
  }

  return frame.content.split(/\r\n|\r|\n/).map((paragraph) => ({
    content: paragraph,
    runs: [{ content: paragraph }]
  }));
}

function editorToSnapshot(editor: EditorDocument): DocumentSnapshot {
  return {
    id: editor.id,
    unit: 'pt',
    bleed: editor.bleed,
    ...(editor.grid ? { grid: { ...editor.grid } } : {}),
    pages: editor.pages.map((page) => ({
      id: page.id,
      width: page.width,
      height: page.height,
      unit: 'pt',
      guides: page.guides.map((guide) => ({ ...guide })),
      textFrames: page.textFrames.map((frame) => ({
        id: frame.id,
        storyId: frame.storyId,
        bounds: [...frame.bounds] as GeometricBounds,
        ...(frame.fillColor ? { fillColor: frame.fillColor } : {}),
        ...(frame.characterStyle
          ? { characterStyle: frame.characterStyle }
          : {}),
        ...(frame.paragraphStyle
          ? { paragraphStyle: frame.paragraphStyle }
          : {}),
        content: frame.content,
        paragraphs: frame.paragraphs.map((paragraph) => ({
          content: paragraph.content,
          ...(paragraph.paragraphStyle
            ? { paragraphStyle: paragraph.paragraphStyle }
            : {}),
          runs: paragraph.runs.map((run) => ({ ...run }))
        }))
      })),
      rectangles: page.rectangles.map((rectangle) => ({
        ...rectangle,
        bounds: [...rectangle.bounds] as GeometricBounds
      })),
      imageFrames: page.imageFrames.map((image) => ({
        ...image,
        bounds: [...image.bounds] as GeometricBounds
      }))
    })),
    swatches: editor.swatches.map((swatch) => ({ ...swatch })),
    characterStyles: editor.characterStyles.map((style) => ({ ...style })),
    paragraphStyles: editor.paragraphStyles.map((style) => ({ ...style })),
    embeddedImages: editor.embeddedImages.map((image) => ({ ...image })),
    layers: editor.layers.map((layer) => ({ ...layer }))
  };
}

function getCurrentSelection(state: AppState):
  | { kind: 'text'; frame: EditorTextFrame }
  | {
      kind: 'rectangle';
      rectangle: EditorRectangle;
      bounds: [number, number, number, number];
    }
  | {
      kind: 'image';
      image: EditorImageFrame;
      bounds: [number, number, number, number];
    }
  | undefined {
  const page = state.editor.pages[state.pageIndex];
  if (!page) {
    return undefined;
  }
  if (state.selection.kind === 'text') {
    const frame = page.textFrames[state.selection.itemIndex];
    return frame ? { kind: 'text', frame } : undefined;
  }
  if (state.selection.kind === 'rectangle') {
    const rectangle = page.rectangles[state.selection.itemIndex];
    return rectangle
      ? {
          kind: 'rectangle',
          rectangle,
          bounds: rectangle.bounds as [number, number, number, number]
        }
      : undefined;
  }
  const image = page.imageFrames[state.selection.itemIndex];
  return image
    ? {
        kind: 'image',
        image,
        bounds: image.bounds as [number, number, number, number]
      }
    : undefined;
}

function ensureEditorGrid(editor: EditorDocument): EditorGrid {
  if (!editor.grid) {
    editor.grid = {
      id: 'PlaygroundGrid',
      self: 'PlaygroundGrid',
      baselineDivision: 14.1732,
      horizontalSpacing: 28.3465,
      verticalSpacing: 28.3465,
      showBaselineGrid: true,
      showDocumentGrid: true
    };
  }
  return editor.grid;
}

function updateFrameContent(frame: EditorTextFrame, content: string): void {
  frame.content = content;
  frame.paragraphs = content.split(/\r\n|\r|\n/).map((paragraph) => ({
    content: paragraph,
    ...(frame.paragraphStyle ? { paragraphStyle: frame.paragraphStyle } : {}),
    runs: [
      {
        content: paragraph,
        ...(frame.characterStyle
          ? { characterStyle: frame.characterStyle }
          : {})
      }
    ]
  }));
}

function syncFrameContent(frame: EditorTextFrame): void {
  frame.content = frame.paragraphs
    .map((paragraph) => paragraph.content)
    .join('\n');
}

function moveBounds(
  bounds: [number, number, number, number],
  deltaX: number,
  deltaY: number
): void {
  bounds[0] += deltaY;
  bounds[1] += deltaX;
  bounds[2] += deltaY;
  bounds[3] += deltaX;
}

function applyBounds(
  node: HTMLElement,
  bounds: readonly number[],
  scale: number
): void {
  const top = bounds[0] ?? 0;
  const left = bounds[1] ?? 0;
  const bottom = bounds[2] ?? top;
  const right = bounds[3] ?? left;
  node.style.left = `${left * scale}px`;
  node.style.top = `${top * scale}px`;
  node.style.width = `${Math.max((right - left) * scale, 1)}px`;
  node.style.height = `${Math.max((bottom - top) * scale, 1)}px`;
}

async function readZipText(zip: JSZip, path: string): Promise<string> {
  const file = zip.file(path);
  if (!file) {
    throw new Error(`Missing IDML part: ${path}`);
  }
  return file.async('text');
}

async function readZipBinary(zip: JSZip, path: string): Promise<Uint8Array> {
  const file = zip.file(path);
  if (!file) {
    throw new Error(`Missing IDML asset: ${path}`);
  }
  const data = await file.async('uint8array');
  return new Uint8Array(data);
}

function parseXml(xml: string, fileName: string): XMLDocument {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error(`Invalid XML in ${fileName}.`);
  }
  return doc;
}

function findPackagePath(
  doc: XMLDocument,
  localName: string
): string | undefined {
  return findPackagePaths(doc, localName)[0];
}

function findPackagePaths(doc: XMLDocument, localName: string): string[] {
  return Array.from(doc.documentElement.children)
    .filter((child) => child.localName === localName)
    .map((child) => getXmlAttribute(child, 'src'))
    .filter(
      (value): value is string => typeof value === 'string' && value.length > 0
    );
}

function getXmlAttribute(node: Element, name: string): string | undefined {
  return node.getAttribute(name) ?? undefined;
}

function elementsByLocalName(root: Element, localName: string): Element[] {
  return Array.from(root.getElementsByTagName('*')).filter(
    (node) => node.localName === localName
  );
}

function directChildrenByLocalName(
  root: Element,
  localName: string
): Element[] {
  return Array.from(root.children).filter(
    (node) => node.localName === localName
  );
}

function firstChildByLocalName(
  root: Element,
  localName: string
): Element | undefined {
  return directChildrenByLocalName(root, localName)[0];
}

function parseBounds(
  value: string | undefined
): [number, number, number, number] {
  const numbers = (value ?? '')
    .trim()
    .split(/\s+/)
    .map((entry) => Number(entry))
    .filter((entry) => Number.isFinite(entry));
  return [
    numbers[0] ?? 0,
    numbers[1] ?? 0,
    numbers[2] ?? numbers[0] ?? 0,
    numbers[3] ?? numbers[1] ?? 0
  ];
}

function snapBounds(
  page: EditorPage | undefined,
  bounds: [number, number, number, number]
): [number, number, number, number] {
  if (!page) {
    return bounds;
  }
  const lines = new Set<number>();
  const grid = ensureEditorGridForPage(page);
  if (grid.showDocumentGrid) {
    const spacingX = clampPositive(grid.horizontalSpacing ?? 28.3465);
    const spacingY = clampPositive(grid.verticalSpacing ?? 28.3465);
    for (let x = 0; x <= page.width; x += spacingX) {
      lines.add(Number(x.toFixed(4)));
    }
    for (let y = 0; y <= page.height; y += spacingY) {
      lines.add(Number(y.toFixed(4)));
    }
  }
  for (const guide of page.guides) {
    lines.add(Number(guide.position.toFixed(4)));
  }
  return [
    snapValue(bounds[0], lines),
    snapValue(bounds[1], lines),
    snapValue(bounds[2], lines),
    snapValue(bounds[3], lines)
  ];
}

function snapValue(value: number, lines: Set<number>): number {
  const threshold = 6;
  let best = value;
  let distance = Number.POSITIVE_INFINITY;
  for (const line of lines) {
    const current = Math.abs(line - value);
    if (current < distance) {
      distance = current;
      best = line;
    }
  }
  return distance <= threshold ? best : value;
}

function ensureEditorGridForPage(_page: EditorPage): EditorGrid {
  return {
    id: 'PageGrid',
    self: 'PageGrid',
    baselineDivision: 14.1732,
    horizontalSpacing: 28.3465,
    verticalSpacing: 28.3465,
    showBaselineGrid: true,
    showDocumentGrid: true
  };
}

function findEmbeddedImage(
  images: readonly EmbeddedImageSnapshot[],
  imageId: string
): EmbeddedImageSnapshot | undefined {
  return images.find((image) => image.id === imageId || image.self === imageId);
}

function parseFrameBounds(node: Element): [number, number, number, number] {
  const directBounds = getXmlAttribute(node, 'GeometricBounds');
  if (directBounds) {
    return parseBounds(directBounds);
  }

  const points = elementsByLocalName(node, 'PathPointType')
    .map((pointNode) => parseAnchor(getXmlAttribute(pointNode, 'Anchor')))
    .filter((point): point is [number, number] => point !== undefined);
  if (points.length === 0) {
    return [0, 0, 0, 0];
  }
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  return [Math.min(...ys), Math.min(...xs), Math.max(...ys), Math.max(...xs)];
}

function parseAnchor(value: string | undefined): [number, number] | undefined {
  const numbers = (value ?? '')
    .trim()
    .split(/\s+/)
    .map((entry) => Number(entry))
    .filter((entry) => Number.isFinite(entry));
  if (numbers.length < 2) {
    return undefined;
  }
  return [numbers[0] ?? 0, numbers[1] ?? 0];
}

function parseCmyk(
  value: string | undefined
): [number, number, number, number] {
  const numbers = (value ?? '')
    .trim()
    .split(/\s+/)
    .map((entry) => Number(entry))
    .filter((entry) => Number.isFinite(entry));
  return [numbers[0] ?? 0, numbers[1] ?? 0, numbers[2] ?? 0, numbers[3] ?? 0];
}

function parseNumberAttribute(node: Element, name: string): number | undefined {
  const value = node.getAttribute(name);
  if (typeof value !== 'string') {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseBooleanAttribute(
  node: Element,
  name: string
): boolean | undefined {
  const value = node.getAttribute(name);
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  return undefined;
}

function parseJustification(
  value: string | undefined
): ParagraphStyleSnapshot['justification'] | undefined {
  switch (value) {
    case 'CenterAlign':
      return 'center';
    case 'RightAlign':
      return 'right';
    case 'LeftJustified':
      return 'justify';
    case 'LeftAlign':
      return 'left';
    default:
      return undefined;
  }
}

function parseCapitalization(
  value: string | undefined
): TextRunSnapshot['capitalization'] | undefined {
  switch (value) {
    case 'AllCaps':
      return 'allCaps';
    case 'SmallCaps':
      return 'smallCaps';
    case 'Normal':
      return 'normal';
    default:
      return undefined;
  }
}

function resolveStyleName(
  map: Map<string, string>,
  value: string | undefined
): string | undefined {
  if (!value) {
    return undefined;
  }
  return map.get(value) ?? value;
}

function countFrames(documentSnapshot: DocumentSnapshot): number {
  return documentSnapshot.pages.reduce((sum, page) => {
    return (
      sum +
      page.textFrames.length +
      page.rectangles.length +
      page.imageFrames.length
    );
  }, 0);
}

function clampPositive(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 1;
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

function mapColor(name: string, alpha = 1): string {
  const palette = new Map<string, [number, number, number]>([
    ['BrandRed', [166, 35, 27]],
    ['BrandBlue', [24, 72, 166]],
    ['Black', [32, 32, 28]],
    ['Paper', [255, 253, 250]],
    ['None', [255, 255, 255]]
  ]);
  const [r, g, b] = palette.get(name) ?? [32, 32, 28];
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatNumber(value: number): string {
  return value.toFixed(1);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  return node;
}
