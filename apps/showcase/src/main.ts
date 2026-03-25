interface ShowcaseScenario {
  readonly title: string;
  readonly description: string;
  readonly svg: string;
  readonly exampleCode: string;
  readonly snapshot: {
    readonly pages: readonly {
      readonly width: number;
      readonly height: number;
    }[];
    readonly swatches: readonly { readonly name: string }[];
  };
}

interface ShowcaseState {
  scenarios: ShowcaseScenario[];
  selectedIndex: number;
}

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Showcase root element not found.');
}

void bootstrap(app);

async function bootstrap(root: HTMLDivElement): Promise<void> {
  const response = await fetch('./dist/showcase-data.json');
  if (!response.ok) {
    throw new Error('Showcase data missing. Run the showcase build first.');
  }

  const state: ShowcaseState = {
    scenarios: (await response.json()) as ShowcaseScenario[],
    selectedIndex: 0
  };

  render(root, state);
}

function render(root: HTMLDivElement, state: ShowcaseState): void {
  const scenario = state.scenarios[state.selectedIndex];
  if (!scenario) {
    root.innerHTML = '<p>Showcase data unavailable.</p>';
    return;
  }

  root.innerHTML = '';
  const shell = el('div', 'showcase');
  const sidebar = el('aside', 'sidebar');
  sidebar.innerHTML = `
    <p class="eyebrow">Aik3n InDiMarx.js</p>
    <h1 class="title">Enterprise showcase for print automation</h1>
    <p class="lede">Curated scenarios that demonstrate how InDiMarx can be positioned for production-minded teams evaluating browser workflows, reusable modules, and IDML generation quality.</p>
  `;

  const scenariosPanel = el('section', 'panel');
  scenariosPanel.innerHTML = '<h2>Scenario library</h2>';
  const list = el('div', 'scenario-list');
  state.scenarios.forEach((item, index) => {
    const card = el(
      'button',
      `scenario-card${state.selectedIndex === index ? ' is-selected' : ''}`
    );
    card.type = 'button';
    card.innerHTML = `<strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.description)}</span>`;
    card.addEventListener('click', () => {
      state.selectedIndex = index;
      render(root, state);
    });
    list.appendChild(card);
  });
  scenariosPanel.appendChild(list);
  sidebar.appendChild(scenariosPanel);

  const actionPanel = el('section', 'panel');
  actionPanel.innerHTML = '<h2>Next enterprise steps</h2>';
  const actions = el('div', 'action-row');
  actions.appendChild(
    button('Open Playground', () => {
      window.open('http://localhost:4173', '_blank', 'noopener,noreferrer');
    })
  );
  actions.appendChild(
    button('Reload showcase', () => {
      render(root, state);
    })
  );
  actionPanel.appendChild(actions);
  sidebar.appendChild(actionPanel);

  const content = el('main', 'content');
  const hero = el('section', 'hero');
  hero.innerHTML = `<h2>${escapeHtml(scenario.title)}</h2><p>${escapeHtml(scenario.description)}</p>`;
  content.appendChild(hero);

  const grid = el('section', 'surface-grid');
  const surface = el('article', 'surface');
  surface.innerHTML = '<h3>Rendered document</h3>';
  const preview = el('div', 'preview');
  preview.innerHTML = scenario.svg;
  surface.appendChild(preview);
  grid.appendChild(surface);

  const detail = el('article', 'detail');
  detail.innerHTML = '<h3>Implementation sketch</h3>';
  const code = document.createElement('pre');
  code.textContent = scenario.exampleCode;
  detail.appendChild(code);

  const facts = el('div', 'facts');
  facts.innerHTML = `
    <div><strong>Pages</strong><span>${String(scenario.snapshot.pages.length)}</span></div>
    <div><strong>Primary format</strong><span>${formatPage(scenario.snapshot.pages[0])}</span></div>
    <div><strong>Swatches</strong><span>${scenario.snapshot.swatches.map((swatch) => swatch.name).join(', ') || 'None'}</span></div>
  `;
  detail.appendChild(facts);
  grid.appendChild(detail);

  content.appendChild(grid);
  shell.appendChild(sidebar);
  shell.appendChild(content);
  root.appendChild(shell);
}

function formatPage(
  page: ShowcaseScenario['snapshot']['pages'][number] | undefined
): string {
  if (!page) {
    return 'Unknown';
  }
  return `${page.width.toFixed(1)} × ${page.height.toFixed(1)} pt`;
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const node = el('button', 'action-button');
  node.type = 'button';
  node.textContent = label;
  node.addEventListener('click', onClick);
  return node;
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
