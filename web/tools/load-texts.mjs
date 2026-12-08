// Carrega a biblioteca (texts/<nível>/p1..p5.js) fora do navegador, igual ao index.html.
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

export const LEVELS = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];
export function loadLib(root = '.', levels = LEVELS) {
  const ctx = {}; ctx.window = ctx;
  for (const l of levels.map(x => x.toLowerCase())) for (let p = 1; p <= 20; p++) {
    const f = `${root}/texts/${l}/p${p}.js`;
    if (existsSync(f)) {
      try { vm.runInNewContext(readFileSync(f, 'utf8'), ctx, { filename: f }); }
      catch (e) { throw new Error(`${f}: ${e.message}`); }
    }
  }
  return ctx.LIB || {};
}
export function loadWordlist(root = '.') {
  const ctx = {}; ctx.window = ctx;
  vm.runInNewContext(readFileSync(`${root}/texts/wordlist.js`, 'utf8'), ctx);
  return ctx.WORDLIST;
}
// mesmas regras do app.js
export const SENT = /[^.!?\n]+(?:[.!?]+["”’']?|$)/g;
export const sentencesOf = t => t.split(/\n+/).filter(p => p.trim()).flatMap(p => (p.match(SENT) || []).filter(s => s.trim()));
export const wordsOf = t => (t.match(/\b[A-Za-z][A-Za-z']*\b/g) || []).map(w => w.toLowerCase());
