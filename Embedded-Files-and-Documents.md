# Embedded Files and Documents

A JAZMIN file can carry files alongside its data: PDFs, images, audio, video, HTML, scripts, styles, fonts, or any
other bytes. Typical uses:

- **Attachments:** the invoice PDF for each statement, the photos taken on a site visit.
- **Branding:** a logo per client.
- **A document:** a template (HTML, CSS, scripts) that renders the data as a page in the
  [viewer](Viewer-and-Browser), or as a PDF on a [server](Server-Side). One file then holds the data *and* how to show it.

How they are stored:

- **Once.** Identical bytes are stored a single time, however many paths or groups refer to them.
- **In 256 KiB blocks,** so part of a large file (a video being sought, a page of a PDF) is read without loading all of it.
- **As they are** when already compressed (JPEG, PNG, MP4, PDF); compressed otherwise.
- **Encrypted and checked** like everything else: `readFile` verifies each file against its SHA-256.
- **Per key** in access-controlled files: each file lists the groups that may see it, and a key never learns the names
  of files it can't see.

## Adding and reading files

```js
import { JazminKey, append, open, write } from '@smithsoft-studios/jazmin';

const owner = JazminKey.generate();
const clientA = owner.createAccessKey();
const clientB = owner.createAccessKey();

const pdf = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(600_000, 32)]); // a stand-in for a real 600 KB PDF
write('statements.jzm', [
  { client: 'A', line: 1, amount: 100 },
  { client: 'B', line: 1, amount: 200 },
], {
  key: owner,
  access: {
    partitionBy: 'client',
    grants: [{ key: clientA, rows: ['A'] }, { key: clientB, rows: ['B'] }],
  },
  files: [
    { path: 'index.html', content: '<h1>Statement</h1>' },                  // groups default to '*': everyone
    { path: 'terms.pdf', content: pdf },
    { path: 'invoices/A.pdf', content: pdf, groups: ['A'] },              // the same bytes: stored once
    { path: 'img/logo-B.svg', content: '<svg xmlns="http://www.w3.org/2000/svg"/>', groups: ['B'] },
  ],
  package: { entry: 'index.html', title: 'Statement' },                     // settings for viewers
});

for (const [who, key] of [['owner', owner], ['client A', clientA], ['client B', clientB]]) {
  const r = open('statements.jzm', { key: key === owner ? owner : key.export() });
  console.log(who.padEnd(9), r.files.map((f) => `${f.path} (${f.type}, ${f.size.toLocaleString('en-US')} bytes)`).join('; '));
  r.close();
}

const a = open('statements.jzm', { key: clientA.export() });
console.log(a.readFile('index.html').toString());                 // a whole file, checked against its SHA-256
console.log(a.readFileRange('invoices/A.pdf', 0, 8).toString());  // bytes [0, 8): only the first block is read
a.close();

append('statements.jzm', { key: owner, addFiles: [{ path: 'news.html', content: '<p>New rates</p>' }], removeFiles: ['terms.pdf'] });
console.log(open('statements.jzm', { key: owner }).files.map((f) => f.path));
```

```text
owner     index.html (text/html, 18 bytes); terms.pdf (application/pdf, 600,009 bytes); invoices/A.pdf (application/pdf, 600,009 bytes); img/logo-B.svg (image/svg+xml, 41 bytes)
client A  index.html (text/html, 18 bytes); terms.pdf (application/pdf, 600,009 bytes); invoices/A.pdf (application/pdf, 600,009 bytes)
client B  index.html (text/html, 18 bytes); terms.pdf (application/pdf, 600,009 bytes); img/logo-B.svg (image/svg+xml, 41 bytes)
<h1>Statement</h1>
%PDF-1.7
[ 'index.html', 'news.html', 'invoices/A.pdf', 'img/logo-B.svg' ]
```

| Who sees a file | `groups` |
|---|---|
| Everyone with a key to the file | `'*'` (the default) |
| Keys for partitions A or B | `['A', 'B']` |
| Keys granted a named file group | `['template']`, with the grant's `files: ['template']` |

- **Reading:** `files` lists what this key can see (`path`, `type`, `size`, `sha256`; the owner also sees `groups`).
  `readFile(path)` returns the bytes, `readFileRange(path, start, end)` part of them, and `openFile(path)` a stream,
  block by block.
- **Media types** come from the extension unless you give `type`.
- **Changing files:** `addFiles` and `removeFiles` work with `update()` and `append()`. A path that exists is replaced.
  Appends keep existing files by reference, and a replaced or removed file keeps its space until `compact()`.

## In .NET

```csharp
using System.Text;
using Jazmin;

var columns = new[] { new JazminColumn("id", JazminType.Int) };
var options = new JazminWriteOptions
{
    Files =
    [
        new JazminFileInput("index.html", Encoding.UTF8.GetBytes("<h1>Report</h1>")),
        new JazminFileInput("data/notes.txt", Encoding.UTF8.GetBytes("Quarterly notes")) { Type = "text/plain" },
    ],
    Package = new JazminPackage { Entry = "index.html", Title = "Report" },
};
using (var writer = JazminWriter.Create("report.jzm", columns, options))
    writer.WriteValues(1L);

using var reader = JazminReader.Open("report.jzm");
foreach (var f in reader.Files) Console.WriteLine($"{f.Path} {f.Type} {f.Size} bytes");
Console.WriteLine(Encoding.UTF8.GetString(reader.ReadFile("data/notes.txt")));
using var stream = reader.OpenFile("index.html"); // seekable; decodes one block at a time
Console.WriteLine(new StreamReader(stream).ReadToEnd());
Console.WriteLine($"entry {reader.Package!.Entry}, title {reader.Package.Title}");
```

```text
data/notes.txt text/plain 15 bytes
index.html text/html 15 bytes
Quarterly notes
<h1>Report</h1>
entry index.html, title Report
```

`JazminFileInput.FromFile(path, filePathOnDisk, groups)` embeds a file from disk, read in blocks so it is never wholly
in memory.

## Documents: a template that shows the data

A **package** is a set of embedded files with an entry page. The [viewer](Viewer-and-Browser) shows it as the file's
document, and `renderPdf` prints it on a [server](Server-Side). The page runs in a sandbox with no network access (apart
from the package's `allowedOrigins`), no browser storage, and no sight of the key. It reads the data through
`window.jazmin`:

```html
<!doctype html>
<html>
<head><link rel="stylesheet" href="style.css"></head>
<body>
  <img id="logo" alt="">
  <h1 id="title"></h1>
  <table id="lines"><thead><tr><th>Date</th><th>Description</th><th>Amount</th></tr></thead><tbody></tbody></table>
  <p>Total: <span id="total"></span></p>
  <script>
    (async () => {
      document.getElementById('title').textContent = jazmin.metadata.title ?? 'Statement';
      document.getElementById('logo').src = jazmin.asset('img/logo.svg');     // an embedded file
      const rows = await jazmin.query(null, { orderBy: 'date', limit: 500, select: ['date', 'description', 'amount'] });
      const body = document.querySelector('#lines tbody');
      let total = 0;
      for (const r of rows) {
        const tr = body.insertRow();
        tr.insertCell().textContent = new Date(r.date).toLocaleDateString();
        tr.insertCell().textContent = r.description;
        tr.insertCell().textContent = r.amount;
        total += Number(r.amount);
      }
      document.getElementById('total').textContent = total.toFixed(2);
      jazmin.ready({ rows: rows.length }); // tells renderPdf the page is complete
    })();
  </script>
</body>
</html>
```

| `window.jazmin` | What it does |
|---|---|
| `metadata`, `columns`, `access`, `rowCount` | About the file, as the key sees it |
| `await query(filter, { orderBy, offset, limit, select })` | A page of rows (`orderBy: '-amount'` for descending) |
| `await count(filter)` | Matching rows |
| `rows()` | Every row, for small data sets (up to 20,000 rows) |
| `asset(path)` | An embedded file as an in-memory URL, for `img.src`, fonts, media |
| `await file(path)` | An embedded file as a `Blob` |
| `download(name, content, type)` | Offers the person a file (CSV, say) |
| `print()`, `navigate(page)`, `ready(info)` | Print, open another page of the package, say the page is complete |

- **Queries run in the viewer,** which holds the reader and the key; only the requested rows cross into the sandbox.
- **Use relative paths** (`img/logo.svg`, `about.html`), plain scripts rather than modules, and `window.jazmin` rather
  than `fetch()`. Links to other `.html` files in the package open inside the viewer.
- **Allowed origins** (`package: { allowedOrigins: ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'] }`)
  let the page load scripts, styles, fonts, images and media from those `https://` origins only. Each is a trade-off:
  that site learns when the document is opened, the document needs the network to show it, and its scripts run with
  the data in view. Files a template needs are better embedded: a font is typically 20–100 KB.
- **WebAssembly** is off unless `package: { allowWasm: true }`.
