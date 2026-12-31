// One-off: put a club's stylesheet under one class so it cannot touch the rest of the site.
// usage: node tools/scope-css.mjs .game-x in.css [more.css] > out.css
import fs from 'node:fs';
import postcss from 'postcss';

const [scope, ...files] = process.argv.slice(2);
const css = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n').replace(/@import[^;]+;/g, '');
const root = postcss.parse(css), names = new Set(), prefix = scope.replace(/\W/g, '') + '-';
root.walkAtRules(/keyframes$/, (r) => { names.add(r.params); r.params = prefix + r.params; });
root.walkDecls(/^animation(-name)?$/, (d) => { d.value = d.value.split(/([\s,]+)/).map((w) => (names.has(w) ? prefix + w : w)).join(''); });
root.walkRules((r) => {
  if (/keyframes$/.test(r.parent.name ?? '')) return;
  r.selectors = [...new Set(r.selectors.map((s) => (/^(:root|html|body|#root)/.test(s) ? s.replace(/^(:root|html|body|#root)/, scope) : `${scope} ${s}`)))];
});
process.stdout.write(root.toString());
