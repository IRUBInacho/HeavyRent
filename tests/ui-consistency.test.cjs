'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');

test('Catálogo inicial contiene 12 equipos (6 construcción y 6 agricultura) con imágenes válidas en assets/', () => {
  const catalogMatch = appJs.match(/const INITIAL_MACHINES = \[([\s\S]*?)\];/);
  assert.ok(catalogMatch, 'No se encontró INITIAL_MACHINES');
  const catalogBlock = catalogMatch[1];

  const codes = [...catalogBlock.matchAll(/code:'(HR-\d+)'/g)].map(m => m[1]);
  assert.equal(codes.length, 12);
  assert.equal(new Set(codes).size, 12);

  const images = [...catalogBlock.matchAll(/image:'([^']+)'/g)].map(m => m[1]);
  assert.equal(images.length, 12);
  for (const img of images) {
    assert.equal(fs.existsSync(path.join(ROOT, 'assets', img)), true, `Falta assets/${img}`);
  }
  assert.equal(fs.existsSync(path.join(ROOT, 'assets', 'hero.webp')), true, 'Falta assets/hero.webp');
});

test('Interfaz incluye barra de accesibilidad, idioma es-CL, skip-link y modal de 5 condiciones', () => {
  assert.match(html, /<html lang="es-CL">/);
  assert.match(html, /Prototipo v1\.4\.1 beta/);
  assert.match(html, /class="skip-link"/);
  assert.match(html, /id="contrast-toggle"/);
  assert.match(html, /id="text-decrease"/);
  assert.match(html, /id="text-increase"/);
  assert.match(html, /id="access-reset"/);
  assert.match(html, /id="rental-terms-dialog"/);
  assert.match(html, /id="modal-confirm-request"[^>]*disabled/);
  assert.match(css, /prefers-reduced-motion/);

  const termsBlock = html.match(/<ol class="terms-list">([\s\S]*?)<\/ol>/);
  assert.ok(termsBlock);
  assert.equal((termsBlock[1].match(/<li>/g) || []).length, 5);
});

test('Consistencia terminológica: sin etiquetas ni botones de pago simulado', () => {
  assert.equal(/pago simulado/i.test(appJs), false);
  assert.equal(/simular pago/i.test(html), false);
  assert.equal(/demo-approve|demo-reject/.test(html), false);
  assert.equal(/demo-approve|demo-reject/.test(appJs), false);
  assert.ok(appJs.includes('Cotización pendiente de confirmación administrativa'));
});
