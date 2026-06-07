const fs = require('fs');

const preload =
  '<link rel="preload" href="./font/material-symbols-v39-latin-regular.woff2" as="font" type="font/woff2" crossorigin fetchpriority="high"/>\n' +
  '<link rel="stylesheet" href="./assets/tabrizi-icons.css"/>';

const iconBlockRe =
  /<style>\s*@font-face\s*\{[^}]*font-family:\s*['"]Material Symbols Outlined['"][\s\S]*?\.icon-fill\s*\{[^}]*\}\s*<\/style>/gi;

const inlineIconRe =
  /@font-face\s*\{[^}]*font-family:\s*['"]Material Symbols Outlined['"][^}]*\}\s*/gi;
const inlineMsRe =
  /\.material-symbols-outlined\s*\{[^}]*font-family:\s*['"]Material Symbols Outlined['"][^}]*\}\s*/gi;
const inlineFillRe = /\.icon-fill\s*\{[^}]*font-variation-settings:[^}]*\}\s*/gi;

const googleRe =
  /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?family=Material\+Symbols[^"]*"\s*\/?>\s*/gi;

const files = fs.readdirSync('.').filter((f) => f.endsWith('.html'));

let count = 0;
for (const f of files) {
  let html = fs.readFileSync(f, 'utf8');
  const orig = html;
  if (!html.includes('material-symbols-v39') && !html.includes('Material+Symbols')) continue;

  if (!html.includes('tabrizi-icons.css')) {
    html = html.replace(/(<meta[^>]*viewport[^>]*\/?>)/i, '$1\n' + preload);
  }
  html = html.replace(iconBlockRe, '');
  html = html.replace(inlineIconRe, '');
  html = html.replace(inlineMsRe, '');
  html = html.replace(inlineFillRe, '');
  html = html.replace(googleRe, '');
  if (html !== orig) {
    fs.writeFileSync(f, html, 'utf8');
    count += 1;
    console.log('updated', f);
  }
}
console.log('done', count);
