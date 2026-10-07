// Runs the wiki's examples, so what the pages show is what the libraries do.
//
// A JavaScript block (```js) that imports '@smithsoft-studios/jazmin' runs as a Node program. A C# block (```csharp)
// that starts with `using Jazmin;` runs as a .NET file-based app. When such a block is followed by a ```text block,
// the program's output must equal that text. Other blocks (fragments) are not run.
//
// Needs the JAZMIN repository (its js/ and dotnet/ folders), next to this wiki or in JAZMIN_REPO.
//   node tools/check-examples.mjs [page.md ...] [--js-only | --dotnet-only] [--print] [--write]
// --write fills the ```text blocks with what the examples print (review the diff before committing).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const wiki = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repo = process.env.JAZMIN_REPO ?? path.resolve(wiki, '../JSZMIN');
const library = pathToFileURL(path.join(repo, 'js/src/index.js')).href;
const browserLibrary = pathToFileURL(path.join(repo, 'js/browser/jazmin-browser.js')).href;
const project = path.join(repo, 'dotnet/src/Jazmin/Jazmin.csproj');
const aspnet = path.join(repo, 'dotnet/src/Jazmin.AspNetCore/Jazmin.AspNetCore.csproj');
if (!fs.existsSync(project)) {
  console.error(`The JAZMIN repository was not found at ${repo}: set JAZMIN_REPO`);
  process.exit(2);
}

const args = process.argv.slice(2);
const only = args.includes('--js-only') ? 'js' : args.includes('--dotnet-only') ? 'csharp' : null;
const print = args.includes('--print'); // show each example's output
const write = args.includes('--write'); // fill each example's ```text block with its actual output
const pages = args.filter((a) => a.endsWith('.md'));
const files = pages.length ? pages.map((p) => path.resolve(wiki, p)) : fs.readdirSync(wiki).filter((f) => f.endsWith('.md')).map((f) => path.join(wiki, f));

/** The fenced blocks of a page: { lang, code, line }. */
function blocks(text) {
  const out = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = /^```(\w*)\s*$/.exec(lines[i]);
    if (!m) continue;
    const start = i;
    const body = [];
    for (i++; i < lines.length && !/^```\s*$/.test(lines[i]); i++) body.push(lines[i]);
    out.push({ lang: m[1], code: body.join('\n'), line: start + 1 });
  }
  return out;
}

const normalize = (s) => s.replace(/\r\n/g, '\n').split('\n').map((l) => l.trimEnd()).join('\n').trim();

function runJs(code, dir) {
  const source = code
    .replaceAll("'@smithsoft-studios/jazmin/browser'", `'${browserLibrary}'`)
    .replaceAll("'@smithsoft-studios/jazmin'", `'${library}'`);
  const file = path.join(dir, 'example.mjs');
  fs.writeFileSync(file, source);
  return spawnSync(process.execPath, [file], { cwd: dir, encoding: 'utf8', timeout: 120_000 });
}

function runCs(code, dir) {
  const refs = [`#:project ${project}`];
  if (code.includes('using Jazmin.AspNetCore;')) refs.push(`#:project ${aspnet}`, '#:sdk Microsoft.NET.Sdk.Web');
  const header = [...refs, '#:property PublishAot=false', '#:property NoWarn=CS0618', ''].join('\n');
  const file = path.join(dir, 'example.cs');
  fs.writeFileSync(file, header + code);
  return spawnSync('dotnet', ['run', '-c', 'Release', file], { cwd: dir, encoding: 'utf8', timeout: 300_000, shell: process.platform === 'win32' });
}

let ran = 0;
let failed = 0;
let skipped = 0;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  const found = blocks(text);
  const outputs = new Map(); // line of a ```text block -> the output to put in it
  for (let b = 0; b < found.length; b++) {
    const { lang, code, line } = found[b];
    const js = (lang === 'js' || lang === 'javascript') && /from '@smithsoft-studios\/jazmin(\/browser)?'/.test(code);
    const cs = lang === 'csharp' && /^using Jazmin;/m.test(code) && !code.includes('// fragment');
    if (!js && !cs) continue;
    if ((only === 'js' && !js) || (only === 'csharp' && !cs) || code.includes('// not run:')) {
      skipped++;
      continue;
    }
    const expected = found[b + 1]?.lang === 'text' ? found[b + 1].code : null;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jazmin-wiki-'));
    const result = js ? runJs(code, dir) : runCs(code, dir);
    fs.rmSync(dir, { recursive: true, force: true });
    ran++;
    const where = `${path.basename(file)}:${line} (${js ? 'js' : 'csharp'})`;
    const output = normalize(result.stdout ?? '');
    if (write && result.status === 0 && expected !== null) {
      outputs.set(found[b + 1].line, output);
      console.log(`wrote ${where}`);
      continue;
    }
    if (result.status !== 0) {
      failed++;
      console.log(`FAIL ${where}: exit ${result.status}\n${(result.stderr || result.stdout || '').split('\n').slice(0, 12).join('\n')}`);
    } else if (expected !== null && output !== normalize(expected)) {
      failed++;
      console.log(`FAIL ${where}: output differs\n--- expected\n${normalize(expected)}\n--- actual\n${output}`);
    } else {
      console.log(`ok   ${where}${expected !== null ? ' (output checked)' : ''}`);
    }
    if (print) console.log(`--- output of ${where}\n${output}\n---`);
  }
  if (outputs.size) {
    const lines = text.split(/\r?\n/);
    const result = [];
    for (let i = 0; i < lines.length; i++) {
      result.push(lines[i]);
      if (!outputs.has(i + 1)) continue;
      result.push(...outputs.get(i + 1).split('\n'));
      while (i + 1 < lines.length && !/^```\s*$/.test(lines[i + 1])) i++; // the old output
    }
    fs.writeFileSync(file, result.join('\n'));
  }
}
console.log(`\n${ran} examples run, ${failed} failed, ${skipped} skipped`);
process.exit(failed ? 1 : 0);
