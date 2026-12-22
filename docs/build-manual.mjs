import { readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = name => new URL(name, import.meta.url);
const read = name => readFileSync(file(name), 'utf8');
const escape = value => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const inline = value => escape(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`(.+?)`/g, '<code>$1</code>');
const source = read('MANUAL_DEL_SISTEMA.md');
const version = source.match(/^Version del manual: (.+)$/m)?.[1].trim() ?? '';
const date = source.match(/^Ultima actualizacion: (.+)$/m)?.[1].trim() ?? '';
const sections = [...source.matchAll(/^## (.+)\r?\n([\s\S]*?)(?=^## |(?![\s\S]))/gm)];

const groups = [
  ['Primeros pasos', [1, 2, 3, 4, 5, 6]],
  ['Comercial', [7, 8, 18, 11, 12, 19, 20]],
  ['Crédito', [13, 14, 15, 25]],
  ['Catálogos y operación', [9, 10, 16, 17]],
  ['Reportes y administración', [21, 22]],
  ['Ayuda y novedades', [23, 24, 26]],
];
const titles = new Map(Object.entries({
  5: 'Menú principal', 13: 'Solicitudes de crédito', 15: 'Órdenes de recaudo',
  16: 'Trámites', 22: 'Configuración', 24: 'Buenas prácticas',
}));
const groupById = new Map(groups.flatMap(([group, ids]) => ids.map(id => [id, group])));
const modules = new Map();

function figure(alt, path) {
  const bytes = readFileSync(file(path));
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const type = jpeg ? 'jpeg' : extname(path).slice(1).replace(/^jpg$/, 'jpeg');
  const label = escape(alt);
  return `<figure><img alt="${label}" loading="lazy" decoding="async" src="data:image/${type};base64,${bytes.toString('base64')}"><figcaption><span>${label}</span><button type="button" class="text-button screenshot-trigger" aria-label="Ampliar captura: ${label}" data-js hidden>Ampliar captura</button></figcaption></figure>`;
}

function renderBlocks(markdown) {
  const lines = markdown.trim().split(/\r?\n/);
  const out = [];
  const cells = line => line.trim().slice(1, -1).split('|').map(cell => inline(cell.trim()));
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const image = line.match(/^!\[(.*?)]\((.*?)\)$/);
    if (image) { out.push(figure(image[1], image[2])); i++; continue; }
    if (line.startsWith('|') && lines[i + 1]?.startsWith('|')) {
      const titles = cells(line).map(cell => `<th scope="col">${cell}</th>`).join('');
      out.push(`<div class="table-scroll"><table><thead><tr>${titles}</tr></thead><tbody>`);
      i += 2;
      while (lines[i]?.startsWith('|')) out.push(`<tr>${cells(lines[i++]).map(cell => `<td>${cell}</td>`).join('')}</tr>`);
      out.push('</tbody></table></div>');
      continue;
    }
    const list = line.match(/^(\d+\.|-) (.+)$/);
    if (list) {
      const ordered = list[1] !== '-';
      const tag = ordered ? 'ol' : 'ul';
      const pattern = ordered ? /^\d+\. (.+)$/ : /^- (.+)$/;
      out.push(`<${tag}${ordered && list[1] !== '1.' ? ` start="${parseInt(list[1], 10)}"` : ''}>`);
      while (lines[i]?.match(pattern)) {
        const item = lines[i++].match(pattern)[1];
        const nested = [];
        while (/^\s{2,}- /.test(lines[i] ?? '')) nested.push(lines[i++].trim());
        out.push(`<li>${inline(item)}${nested.length ? renderBlocks(nested.join('\n')) : ''}</li>`);
      }
      out.push(`</${tag}>`);
      continue;
    }
    const css = line.startsWith('Todos los nombres,') ? ' class="demo-note"' : '';
    out.push(`<p${css}>${inline(line.trim())}</p>`);
    i++;
  }
  return out.join('\n');
}

function topicParts(markdown) {
  const [intro, ...parts] = markdown.split(/^### /m);
  return { intro, topics: parts.map(part => {
    const newline = part.indexOf('\n');
    return { title: part.slice(0, newline).trim(), body: part.slice(newline + 1) };
  }) };
}

const stepLabels = ['Cotización', 'Solicitud', 'Validaciones y soportes', 'Revisión', 'Aprobación'];
function practice(markdown) {
  const { intro, topics } = topicParts(markdown);
  if (topics.length !== stepLabels.length) throw new Error('Actualiza los rótulos de las etapas del caso práctico.');
  const nav = stepLabels.map((label, i) => `<a href="#caso-paso-${i + 1}"><span aria-hidden="true">${i + 1}</span>${label}</a>`).join('');
  const steps = topics.map(({ title, body }, i) => `<article id="caso-paso-${i + 1}" class="practice-step" data-step="${i + 1}" aria-labelledby="step-title-${i + 1}">
    <h3 id="step-title-${i + 1}" tabindex="-1">${inline(title)}</h3>
    ${renderBlocks(body)}
    <div class="practice-actions" data-js hidden>
      <label class="step-check"><input type="checkbox" value="${i + 1}"> Marcar etapa como completada</label>
      ${i > 0 ? `<a class="button secondary" href="#caso-paso-${i}">Anterior</a>` : ''}
      <a class="button primary" href="#${i === topics.length - 1 ? 'modulos' : `caso-paso-${i + 2}`}">${i === topics.length - 1 ? 'Explorar módulos' : 'Siguiente etapa →'}</a>
    </div>
  </article>`).join('\n');
  return `<section id="caso-practico" class="practice" aria-labelledby="practice-heading">
    <p class="eyebrow">CAPACITACIÓN · 5 ETAPAS</p>
    <h2 id="practice-heading" class="page-heading" tabindex="-1">Caso práctico: de la cotización a la aprobación</h2>
    ${renderBlocks(intro)}
    <div class="progress-row" data-js hidden><span id="step-progress-label" role="status">0 de 5 etapas completadas</span><progress id="step-progress" aria-labelledby="step-progress-label" max="5" value="0"></progress><button type="button" class="text-button" id="reset-progress" hidden>Reiniciar progreso</button></div>
    <nav class="practice-nav" aria-label="Etapas del caso práctico">${nav}</nav>
    ${steps}
  </section>`;
}

const content = sections.map(([, heading, markdown]) => {
  const numbered = heading.match(/^(\d+)\. (.+)$/);
  if (!numbered) return practice(markdown);
  const number = Number(numbered[1]);
  const group = groupById.get(number);
  if (!group) throw new Error(`El módulo ${number} no está asignado a un grupo.`);
  const title = titles.get(numbered[1]) ?? numbered[2];
  const id = `modulo-${number}`;
  const { intro, topics } = topicParts(markdown);
  modules.set(number, { title, id, topicCount: topics.length });
  const topicNav = topics.length > 1
    ? `<nav class="topic-nav" aria-label="En este módulo"><strong>En este módulo</strong><ul>${topics.map(({ title }, i) => `<li><a href="#${id}-tema-${i + 1}">${escape(title)}</a></li>`).join('')}</ul></nav>`
    : '';
  return `<section id="${id}" class="module" aria-labelledby="${id}-heading" data-group="${escape(group)}">
    <p class="eyebrow">${escape(group)} · MÓDULO ${number}</p>
    <h2 class="page-heading" id="${id}-heading" tabindex="-1">${inline(title)}</h2>
    ${topicNav}
    ${renderBlocks(intro)}
    ${topics.map(({ title, body }, i) => `<div class="module-topic" id="${id}-tema-${i + 1}"><h3 tabindex="-1">${inline(title)}</h3>${renderBlocks(body)}</div>`).join('\n')}
  </section>`;
}).join('\n');

const nav = groups.map(([group, ids]) => `<details class="nav-group"><summary>${escape(group)}</summary>${ids.map(number => {
  const { id, title } = modules.get(number);
  return `<a class="nav-link" href="#${id}">${escape(title)}</a>`;
}).join('')}</details>`).join('\n');

const catalog = groups.map(([group, ids]) => `<section class="catalog-group"><h3>${escape(group)}</h3><div class="card-grid">${ids.map(number => {
  const { id, title, topicCount } = modules.get(number);
  const detail = topicCount ? `${topicCount} ${topicCount === 1 ? 'tema' : 'temas'}` : 'Ver instrucciones';
  return `<a class="topic-card" href="#${id}"><strong>${escape(title)}</strong><span>${detail}</span><span class="card-arrow" aria-hidden="true">→</span></a>`;
}).join('')}</div></section>`).join('\n');

// Read the literal palette without needing a TypeScript runtime or frontend dependencies.
const crmTokens = new Map([...read('../frontend/src/designTokens.ts').matchAll(/^export const ui([A-Z]\w+) = '(#[\da-f]{6})';$/gim)]
  .map(([, name, value]) => [name, value]));
const palette = ['Navy', 'NavyDeep', 'NavyLight', 'Primary', 'PrimaryDark', 'Accent', 'Page', 'Surface',
  'Soft', 'Tint', 'TintBorder', 'Border', 'InputBorder', 'Ink', 'Muted', 'HeroText'];
const token = key => {
  if (!crmTokens.has(key)) throw new Error(`Falta el color ui${key} en la paleta del CRM.`);
  return crmTokens.get(key);
};
const declarations = palette.map(key => `  --crm-${key.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}: ${token(key)};`).join('\n');
const replacements = { CSS: `:root {\n${declarations}\n}\n${read('manual-ui.css')}`, JS: read('manual-ui.js'),
  NAVIGATION: nav, CATALOG: catalog, CONTENT: content, VERSION: escape(version), DATE: escape(date),
  THEME: token('NavyDeep') };
const html = read('manual-layout.html').replace(/@@([A-Z]+)@@/g, (_, key) => replacements[key]).replace(/[ \t]+$/gm, '');
const output = file('MANUAL_DEL_SISTEMA.html');
writeFileSync(output, html);
console.log(`Manual HTML generado: ${fileURLToPath(output)}`);
