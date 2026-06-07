import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '..');
const pages = {
  'asli.html': 'home',
  'qeimat.html': 'prices',
  'kif.html': 'wallet',
  'dr.html': 'orders',
  'hesab.html': 'account',
  'elanat.html': 'announcements',
  'havale.html': 'transfers',
  'havaleha.html': 'transfers',
};

const cssLink = '<link rel="stylesheet" href="./assets/site-chrome.css"/>';
const chromeScripts =
  '<script src="./assets/tabrizi-api.js"></script>\n<script src="./assets/tabrizi-site-chrome.js"></script>';

for (const [file, pageId] of Object.entries(pages)) {
  const fp = path.join(root, file);
  let html = fs.readFileSync(fp, 'utf8');

  const start = html.indexOf('<header id="app-header"');
  if (start >= 0) {
    const contentStart = html.indexOf('<div class="pt-16 md:pt-8', start);
    const mainIdx = html.indexOf('<main', start);
    const cutAt =
      contentStart > start ? contentStart : mainIdx > start ? mainIdx : -1;
    if (cutAt > start) {
      html =
        html.slice(0, start) +
        '<div id="tabrizi-chrome-mount"></div>\n\n' +
        html.slice(cutAt);
    }
  }

  if (!html.includes('site-chrome.css')) {
    html = html.replace(
      /(<link rel="stylesheet" href="\.\/assets\/tabrizi-icons\.css"\/>)/,
      `$1\n${cssLink}`,
    );
  }

  html = html.replace(/<body([^>]*)>/, (m, attrs) => {
    if (attrs.includes('data-tabrizi-page')) return m;
    return `<body${attrs} data-tabrizi-page="${pageId}">`;
  });

  if (!html.includes('tabrizi-site-chrome.js')) {
    if (html.includes('tabrizi-api.js')) {
      html = html.replace(
        /<script src="\.\/assets\/tabrizi-api\.js"><\/script>/,
        chromeScripts,
      );
    } else {
      html = html.replace('</body>', `${chromeScripts}\n</body>`);
    }
  }

  fs.writeFileSync(fp, html, 'utf8');
  console.log('patched', file);
}
