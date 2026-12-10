import * as esbuild from 'esbuild';
import { copyFileSync, readFileSync, writeFileSync } from 'fs';
import { join, resolve } from 'path'

const repositoryRoot = resolve('.')
const distDirectory = join(repositoryRoot, 'dist')
const umamiScript = '<script defer src="https://cloud.umami.is/script.js" data-website-id="e6d0a548-9b2f-489a-b0ef-146ead759c13" data-performance="true" data-errors="true"></script>'

esbuild.build({
  entryPoints: [join(repositoryRoot, 'src/js/main.js')],
  bundle: true,
  minify: true,
  outfile: join(distDirectory, 'output.js'),
  format: 'esm'
}).then(() => esbuild.build({
  entryPoints: [join(repositoryRoot, 'src/js/route-worker.js')],
  bundle: true,
  minify: true,
  outfile: join(distDirectory, 'route-worker.js'),
  format: 'esm',
})).then(() => {
  copyFileSync(
      join(repositoryRoot, 'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'),
      join(repositoryRoot, 'src/js/maplibre-gl-worker.mjs')
  );
  copyFileSync(
    join(repositoryRoot, 'src/js/maplibre-gl-worker.mjs'),
    join(distDirectory, 'maplibre-gl-worker.mjs'),
  )
  copyFileSync(
    join(repositoryRoot, 'src/js/service-worker.js'),
    join(distDirectory, 'service-worker.js'),
  )
  const indexHtml = readFileSync(join(repositoryRoot, 'index.html'), 'utf8')
  if (!indexHtml.includes('</head>')) {
    throw new Error('Unable to inject analytics script: index.html is missing </head>')
  }
  writeFileSync(
    join(distDirectory, 'index.html'),
    indexHtml.replace('</head>', `  ${umamiScript}\n</head>`),
  )
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});