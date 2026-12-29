const root = document.documentElement;
let theme;
try { theme = localStorage.getItem('theme'); } catch {}
root.dataset.theme = theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v !== undefined) n[k] = v;
  n.append(...kids.flat().filter(Boolean));
  return n;
}
export const safeUrl = u => /^(https?:\/\/|mailto:|tel:|\/)/i.test(u || '') ? u : '#';
export const link = (label, url, cls) => el('a', { textContent: label, href: safeUrl(url), className: cls,
  target: /^https?:/.test(url) ? '_blank' : undefined, rel: 'noopener' });
export const photo = (d, size) => el('img', { className: 'avatar', alt: d.name, width: size, height: size,
  src: `https://github.com/${encodeURIComponent(d.github)}.png?size=${size * 3}` });
export async function load() {
  const r = await fetch('/data/site.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('Could not load site data');
  return r.json();
}
document.body.append(el('button', { className: 'toggle', textContent: '◐', ariaLabel: 'Switch light or dark', onclick() {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch {}
} }));
