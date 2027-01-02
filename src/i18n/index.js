// English is the base language: source texts in the UI and video are English.
// To add a language, copy de.js, translate the values and register the file here.
import de from './de.js';
import en from './en.js';
import es from './es.js';
import fr from './fr.js';
import pt from './pt.js';

const FILES = { de, en, es, fr, pt };

export const LANGUAGES = { en: 'English', de: 'Deutsch', es: 'Español', fr: 'Français', pt: 'Português' };

export function pickLanguage(saved, preferred = []) {
  if (LANGUAGES[saved]) return saved;
  return preferred.map((l) => l.slice(0, 2).toLowerCase()).find((l) => LANGUAGES[l]) || 'en';
}

let lang = 'en';
export const language = () => lang;
export const locale = () => FILES[lang]?.locale || 'en-GB';
// Untranslated texts fall back to the English source.
export const tr = (text) => FILES[lang]?.texts[text] ?? text;

const nodes = [];

// Remembers the English originals of the static UI so the language can change without a reload.
export function collect(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, text = node.data.trim();
    if (/\p{L}/u.test(text)) nodes.push([text, (v) => { node.data = node.data.replace(node.data.trim(), () => v); }]);
  }
  for (const name of ['placeholder', 'aria-label']) {
    for (const el of root.querySelectorAll(`[${name}]`)) nodes.push([el.getAttribute(name), (v) => el.setAttribute(name, v)]);
  }
}

export function setLanguage(next) {
  lang = next;
  document.documentElement.lang = next;
  document.title = tr('Travel Timeline');
  for (const [text, apply] of nodes) apply(tr(text));
}
