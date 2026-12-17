import fs from 'fs'

var site = process.env.SITE_URL || 'https://vtw42b22dk-creator.github.io/SINAPSE-APP/'
if (!site.endsWith('/')) site += '/'

var manifestPath = 'dist/manifest.webmanifest'
var m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
m.start_url = site
m.scope = site
m.id = site
m.display = 'standalone'
m.icons = [
  {
    src: site + 'favicon.svg',
    sizes: 'any',
    type: 'image/svg+xml',
    purpose: 'any maskable',
  },
]
fs.writeFileSync(manifestPath, JSON.stringify(m, null, 2) + '\n')

var htmlPath = 'dist/index.html'
var html = fs.readFileSync(htmlPath, 'utf8')
var canonical = '<link rel="canonical" href="' + site + '" />'
if (html.indexOf('rel="canonical"') < 0) {
  html = html.replace('<head>', '<head>\n    ' + canonical)
}
var appleStart = '<meta name="apple-mobile-web-app-starturl" content="' + site + '" />'
if (html.indexOf('apple-mobile-web-app-starturl') < 0) {
  html = html.replace(
    '<meta name="apple-mobile-web-app-title"',
    appleStart + '\n    <meta name="apple-mobile-web-app-title"'
  )
}
var guard = [
  '<script>',
  '(function(){',
  'try{',
  'if(sessionStorage.getItem("sinapse-html-check"))return;',
  'var s=document.querySelector(\'script[src*="assets/index-"]\');',
  'if(!s)return;',
  'var cur=s.getAttribute("src")||"";',
  'fetch("./index.html?v="+Date.now(),{cache:"no-store"}).then(function(r){return r.text()}).then(function(html){',
  'var m=/assets\\/index-[^"]+\\.js/.exec(html);',
  'if(!m||cur.indexOf(m[0])>=0)return;',
  'sessionStorage.setItem("sinapse-html-check","1");',
  'location.replace(location.pathname+"?v="+Date.now()+location.hash);',
  '}).catch(function(){});',
  '}catch(e){}',
  '})();',
  '</script>',
].join('')
if (html.indexOf('sinapse-html-check') < 0) html = html.replace('</body>', '    ' + guard + '\n  </body>')
fs.writeFileSync(htmlPath, html)
fs.writeFileSync('dist/404.html', html)

console.log('PWA patched for', site)
