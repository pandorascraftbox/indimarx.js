import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = new URL('../', import.meta.url);
const workspaceRoot = new URL('../../../', import.meta.url);
const port = Number.parseInt(process.env.PORT ?? '4173', 10);

const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml; charset=utf-8'],
  ['.map', 'application/json; charset=utf-8']
]);

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
    const safePath = normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');

    let filePath = join(root.pathname, safePath);
    if (safePath === '/vendor/jszip.js') {
      filePath = join(
        workspaceRoot.pathname,
        'node_modules/jszip/dist/jszip.min.js'
      );
    } else if (safePath.startsWith('/vendor/indimarx/')) {
      const relativePath = safePath.replace('/vendor/indimarx/', '');
      filePath = join(
        workspaceRoot.pathname,
        'packages/core/dist',
        relativePath
      );
    }

    const content = await readFile(filePath);
    const contentType =
      mimeTypes.get(extname(filePath)) ?? 'application/octet-stream';

    response.writeHead(200, { 'Content-Type': contentType });
    response.end(content);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
  }
});

server.listen(port, () => {
  process.stdout.write(
    `InDiMarx playground running at http://localhost:${port}\n`
  );
});
