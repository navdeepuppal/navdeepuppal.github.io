// Turns the text lines of a resume into site data. Rule-based, so the result is always reviewed before publishing.
const HEADINGS = {
  summary: /^(professional |career |executive )?(summary|profile|objective)$|^about( me)?$/,
  experience: /^((work|professional|relevant) )?(experience|employment)( history)?$|^work history$/,
  education: /^(education(al)?( (background|qualifications?))?|academics?|academic (background|qualifications?))$/,
  skills: /^((technical|key|core) )?(skills|competencies)( (&|and) (tools|interests|abilities))?$|^technologies$/,
  projects: /^((key|academic|personal) )?projects$/,
  certifications: /^(certifications?|certificates|licen[cs]es)( (&|and) (certifications?|courses|trainings?))?$|^(courses|trainings?)( (&|and) certifications?)?$/,
  other: /^(achievements|awards|hobbies|interests|languages|declaration|volunteer(ing)?( experience)?|extra[- ]?curricular.*|publications|references|personal details)$/
};
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
const DATE = `(?:(?:${MONTH}|\\d{1,2}\\/)\\s*['’]?\\s*)?(?:19|20)\\d{2}`;
const RANGE = new RegExp(`\\(?\\b${DATE}(?:\\s*(?:-|–|—|to)\\s*(?:${DATE}|present|current|till date|now))?\\)?`, 'i');
const BULLET = /^\s*[•●▪◦‣∙·\uf0b7\uf0a7*➢►-]\s*/;
const clean = s => s.replace(/\s+/g, ' ').replace(/^[\s|,:–—-]+|[\s|,:–—-]+$/g, '');
const heading = line => {
  const k = clean(line).toLowerCase();
  return k.length < 45 && Object.keys(HEADINGS).find(h => HEADINGS[h].test(k));
};

function entries(lines) {
  const out = [];
  let cur, last;
  for (const raw of lines) {
    const bullet = BULLET.test(raw);
    let text = clean(raw.replace(BULLET, ''));
    if (!text) continue;
    if (bullet) {
      cur ||= out[out.push({ title: '', org: '', period: '', points: [] }) - 1];
      cur.points.push(text); last = 'point'; continue;
    }
    const date = text.match(RANGE);
    const period = date ? date[0].replace(/[()]/g, '') : '';
    if (date) text = clean(text.replace(date[0], ''));
    // A wrapped bullet continues the previous point
    if (!date && last === 'point' && /^[a-z(]/.test(text)) { cur.points[cur.points.length - 1] += ' ' + text; continue; }
    const parts = text.split(/\s+[|–—]\s+|\s+-\s+|\s+at\s+|\t+/).map(clean).filter(Boolean);
    if (cur && last === 'head' && !(period && cur.period)) {
      cur.period ||= period;
      if (!cur.org) cur.org = parts.join(', '); else if (parts.length) cur.points.push(parts.join(', '));
    } else if (cur && period && !text && !cur.period) {
      cur.period = period;
    } else {
      cur = { title: parts.shift() || '', org: parts.join(', '), period, points: [] };
      out.push(cur);
    }
    last = 'head';
  }
  return out;
}

export function parseResume(lines) {
  const sec = { top: [] };
  let now = 'top';
  for (const line of lines) {
    const h = heading(line);
    if (h) { now = h; sec[h] ||= []; } else (sec[now] ||= []).push(line);
  }
  const all = lines.join('\n');
  const top = sec.top.map(clean).filter(Boolean);
  const contact = /@|https?:|www\.|linkedin|github|\d{5}/i;
  const name = top.find(l => !contact.test(l)) || '';
  const skills = (sec.skills || []).flatMap(l => clean(l.replace(BULLET, '')).replace(/^[^:]{2,40}:/, '').split(/[,|•;]|\s{3,}/)).map(clean).filter(s => s && s.length < 60);
  const certifications = [];
  for (const l of sec.certifications || []) {
    const t = clean(l.replace(BULLET, ''));
    if (t && !BULLET.test(l) && /^[a-z(]/.test(t) && certifications.length) certifications[certifications.length - 1] += ' ' + t;
    else if (t) certifications.push(t);
  }
  const found = all.match(/linkedin\.com\/in\/[\w%-]+/i);
  return {
    name,
    headline: top.find(l => l !== name && !contact.test(l) && l.length < 90) || '',
    summary: (sec.summary || []).map(l => clean(l.replace(BULLET, ''))).join(' '),
    email: all.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/)?.[0] || '',
    phone: top.join(' ').match(/(\+\d{1,3}[\s-]?)?\b\d{5}[\s-]?\d{5}\b/)?.[0] || '',
    linkedin: found ? 'https://www.' + found[0] : '',
    experience: entries(sec.experience || []),
    education: entries(sec.education || []),
    projects: entries(sec.projects || []),
    skills: [...new Set(skills)],
    certifications
  };
}
