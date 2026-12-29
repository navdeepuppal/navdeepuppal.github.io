import { el, load } from './common.js';
import { parseResume } from './parser.js';
import { pdfLines } from './pdf-lines.js';

const $ = id => document.getElementById(id);
const REPO = 'https://api.github.com/repos/navdeepuppal/navdeepuppal.github.io/contents/';
let data, pdfFile;

const field = (label, value, onInput, rows) => {
  const input = el(rows ? 'textarea' : 'input', { value: value || '', rows, oninput: () => onInput(input.value) });
  if (!rows) input.type = 'text';
  return el('label', { className: 'f' }, label, input);
};
const toList = v => v.split('\n').map(s => s.trim()).filter(Boolean);

function group(key, title) {
  const box = el('div', {}, el('h3', { textContent: title, style: 'margin:22px 0 8px' }));
  data[key].forEach((x, i) => box.append(el('div', { className: 'card' },
    field('Title', x.title, v => x.title = v), field('Company or school', x.org, v => x.org = v),
    field('Dates', x.period, v => x.period = v), field('Points (one per line)', x.points.join('\n'), v => x.points = toList(v), 4),
    el('button', { textContent: 'Remove', onclick: () => { data[key].splice(i, 1); render(); } }))));
  box.append(el('button', { textContent: '+ Add', onclick: () => { data[key].push({ title: '', org: '', period: '', points: [] }); render(); } }));
  return box;
}

function render() {
  const text = (k, label, rows) => field(label, data[k], v => data[k] = v, rows);
  $('form').replaceChildren(
    text('name', 'Name'), text('headline', 'Headline'), text('location', 'Location'), text('summary', 'Summary', 4),
    text('email', 'Email'), text('phone', 'Phone'),
    field('Links (one per line: Label | https://...)', data.links.map(l => `${l.label} | ${l.url}`).join('\n'),
      v => data.links = toList(v).map(s => { const [label, ...u] = s.split('|'); return { label: label.trim(), url: u.join('|').trim() }; }).filter(l => l.url), 4),
    group('experience', 'Experience'), group('projects', 'Projects'), group('education', 'Education'),
    field('Skills (one per line)', data.skills.join('\n'), v => data.skills = toList(v), 8),
    field('Certifications (one per line)', data.certifications.join('\n'), v => data.certifications = toList(v), 6));
}

// Resume values replace old ones; anything the resume does not contain is kept.
function merge(found) {
  for (const [k, v] of Object.entries(found)) if (k !== 'linkedin' && v.length) data[k] = v;
  if (found.linkedin) data.links = [...data.links.filter(l => l.label !== 'LinkedIn'), { label: 'LinkedIn', url: found.linkedin }];
}

async function read(file) {
  if (!file) return;
  $('status').textContent = 'Reading…';
  try {
    const lines = await pdfLines(await file.arrayBuffer());
    if (lines.join('').length < 100) throw new Error('No text found. This looks like a scanned image; export the resume as a text PDF.');
    const found = parseResume(lines);
    merge(found); pdfFile = file; render();
    const missing = ['summary', 'experience', 'education', 'skills', 'projects', 'certifications'].filter(k => !found[k].length);
    $('status').textContent = `Read ${file.name}. Check the details below.` + (missing.length ? ` Not found in the resume, so the old values are kept: ${missing.join(', ')}.` : '');
  } catch (e) { $('status').textContent = 'Could not read the file. ' + e.message; }
}

async function gh(path, token, options = {}) {
  const r = await fetch(REPO + path, { ...options, cache: 'no-store', headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' } });
  if (r.status === 404 && !options.method) return null;
  if (!r.ok) throw new Error(r.status === 401 ? 'The token is wrong or expired.' : [403, 404].includes(r.status) ? 'The token has no write access to this repository.' : `GitHub error ${r.status}.`);
  return r.json();
}
async function put(path, bytes, token) {
  const old = await gh(path, token);
  let bin = '';
  bytes.forEach(b => bin += String.fromCharCode(b));
  await gh(path, token, { method: 'PUT', body: JSON.stringify({ message: 'Update ' + path + ' from Update Site', content: btoa(bin), sha: old?.sha }) });
}

$('publish').onclick = async () => {
  const token = $('token').value.trim();
  if (!token) return $('result').textContent = 'Paste your GitHub token first.';
  if (!data.name.trim()) return $('result').textContent = 'Name is empty.';
  $('publish').disabled = true; $('result').textContent = 'Publishing…';
  try {
    try { $('remember').checked ? localStorage.setItem('ghToken', token) : localStorage.removeItem('ghToken'); } catch {}
    const out = { ...data, phone: $('showPhone').checked ? data.phone : '' };
    if ($('sharePdf').checked && pdfFile) {
      await put('data/resume.pdf', new Uint8Array(await pdfFile.arrayBuffer()), token);
      out.resume = '/data/resume.pdf';
    } else if (!$('sharePdf').checked) out.resume = '';
    await put('data/site.json', new TextEncoder().encode(JSON.stringify(out, null, 2)), token);
    data.resume = out.resume;
    $('result').textContent = 'Published. The live site usually updates within a few minutes.';
  } catch (e) { $('result').textContent = e.message; }
  $('publish').disabled = false;
};

$('file').onchange = e => read(e.target.files[0]);
for (const type of ['dragover', 'dragleave', 'drop']) $('drop').addEventListener(type, e => {
  e.preventDefault(); $('drop').classList.toggle('over', type === 'dragover');
  if (type === 'drop') read(e.dataTransfer.files[0]);
});
try { const t = localStorage.getItem('ghToken'); if (t) { $('token').value = t; $('remember').checked = true; } } catch {}
data = await load();
$('showPhone').checked = !!data.phone;
$('sharePdf').checked = !!data.resume;
render();
