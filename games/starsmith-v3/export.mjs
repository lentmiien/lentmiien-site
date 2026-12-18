// Optional single-file edition. An import map keeps the modules separate and
// avoids a bundler dependency. The normal web build uses index.html directly.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { extname } from "node:path";

const read = path => readFileSync(path, "utf8");
const mime = { ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml" };
const data = (type, bytes) => "data:" + type + ";base64," + bytes.toString("base64");
const asset = path => data(mime[extname(path)], readFileSync(path));

const imports = {};
for (const file of readdirSync("js").filter(name => name.endsWith(".js"))) {
  const code = read("js/" + file)
    .replaceAll('from "./', 'from "starsmith/')
    .replace('new URL("../img/arena.png", import.meta.url)', 'document.getElementById("arena-art").src');
  imports["starsmith/" + file] = data("text/javascript", Buffer.from(code));
}

// The artwork is already in the file, so there are no preload requests.
const css = read("css/style.css")
  .replaceAll('url("../img/forge.png")', 'var(--landscape)')
  .replace(/url\("\.\.\/(.*?)"\)/g, (_, path) => 'url("' + asset(path) + '")');
const html = read("index.html")
  .replace(/  <link rel="preload".*\n/g, "")
  .replace(/"\.\/(img\/[^"]+)"/g, (_, path) => '"' + asset(path) + '"')
  .replace('<link rel="stylesheet" href="./css/style.css">', () =>
    // CSS custom properties have browser-specific size limits. Use a blob URL
    // so all layouts can share one copy of the title artwork.
    `<script>
      const bytes = Uint8Array.from(atob("${readFileSync("img/forge.png").toString("base64")}"), ch => ch.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], {type:"image/png"}));
      document.documentElement.style.setProperty("--landscape", "url(" + url + ")");
    </script><style>${css}</style>`)
  .replace('<script type="module" src="./js/main.js"></script>', () => [
    '<img hidden id="arena-art" alt="" src="' + asset("img/arena.png") + '">',
    '<script type="importmap">' + JSON.stringify({ imports }) + '</script>',
    '<script type="module">import "starsmith/main.js";</script>',
    '<!-- Jersey 10\n' + read("fonts/LICENSE") + '-->',
  ].join("\n"));
mkdirSync("dist", {recursive:true});
writeFileSync("dist/Starsmith-III.html", html);
console.log("Created dist/Starsmith-III.html");
