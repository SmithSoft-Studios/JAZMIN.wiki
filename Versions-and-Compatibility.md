# Versions and Compatibility

The JavaScript and .NET libraries share one version number, and every release of both reads and writes the same
files. The **file format** has its own version: every 1.x release writes **format 1.0**.

| Release | Date | Format | Highlights |
|---|---|---|---|
| **1.8.12** | 2026-12-26 | 1.0 | Security: a document's allowed origins are now checked when a file is read, not only when it is written. A viewer or server that renders a file written by another tool keeps only `package.allowedOrigins` entries that are exactly an `https` origin, so such a file can no longer widen or add a directive to the page's Content-Security-Policy ([advisory](https://github.com/SmithSoft-Studios/JAZMIN/security/advisories/GHSA-vj7r-v8fm-79m7)). Only the JavaScript and .NET libraries build a policy; files written by the libraries are unchanged. No file format change |
| **1.8.11** | 2026-12-25 | 1.0 | Security: a file that a new version takes the place of (`update`, `compact`, the calls that change keys, a write or an export over a file) keeps its owner, its group and its access list; up to 1.8.10 it kept its permissions only. Upgrade every program that changes files of another user, files with an access list of their own, or files in a folder that others can write in, then check those files ([advisory](https://github.com/SmithSoft-Studios/JAZMIN/security/advisories/GHSA-6r7q-w477-58f3)). CSV, XML and JSON text that is not what it says is refused; a write, export or key rotation that fails leaves the file that was there |
| **1.8.10** | 2026-12-23 | 1.0 | Security (.NET): a key keeps its limit on what it may send back when an update changes masks. .NET 1.8.0 to 1.8.9 left the limit out of every grant that lists its column groups: upgrade every .NET program that changes masks in such files, and [give those keys their limits again](Embedded-Files-and-Documents#different-keys-different-changes-new-in-180). JavaScript was not affected. A CSV header that names a column twice is refused when you give the columns (one value of each row was dropped). .NET writes floats and JSON text in CSV and XML as the other libraries do, and `CsvFormat.Write` takes a line end. **A grant that leaves out its rows or its columns warns:** say `rows: '*'` and `columns: '*'` (.NET `AllRows`, `AllColumns`) |
| **1.8.9** | 2026-12-21 | 1.0 | Fixes for shared files. A key's limit on what it may send back is kept when you allow less for a while: 1.8.0 to 1.8.8 left it out of the file, so upgrade every program that writes such files and [grant those keys again](Sending-Records-Back). Change files: an added row whose key names its partition, rows with no partition value, and the file's lock held from before the file is read. Masks changed in updates keep the right keys. **JavaScript exports give the columns of `select` in the order asked and refuse a name they do not have** (they gave the table's order) |
| **1.8.8** | 2026-12-20 | 1.0 | Security: a mask whose column group has other columns is refused. If you named a column group `mask.<column>` or `mask.<column>.open` yourself, masking that column gave keys the group's other columns: [check those files](Masked-Columns#your-own-column-groups-use-other-names). Only the file's owner could cause it |
| **1.8.7** | 2026-12-19 | 1.0 | Security: `append` keeps an online key's unlock token when it grants the key again. It gave the key another one, but whoever had the old token and the key could still get at data added later, with modified software. If you cancelled a token with `append`, run `compact` or `update` on the file once; to cancel one, use `update` |
| **1.8.6** | 2026-12-19 | 1.0 | Security: in a column masked in some rows only, a row changed so that it matches the mask's `rows` is masked; its value stayed readable in `<column>_unmasked` (also in 1.7.8). If you update such files, write them again once with `update` or `compact`. Setting a masked column to null leaves no old value; `keyColumns` naming such a column is refused |
| **1.8.5** | 2026-12-19 | 1.0 | Security: Node.js 26 needs 26.15.1 or later (CVE-2026-143945). A damaged file whose table repeats a column name is refused, and in JavaScript so is an empty key or password (`''`): leave the option out. Fixes: export shapes group equal decimals together; package settings that are not a JSON object are damage; .NET's `Verify()` reads the package settings; a publisher result's times keep their milliseconds |
| **1.8.4** | 2026-10-31 | 1.0 | Fix (JavaScript server): `renderPdf` applies the PDF page settings stored with the shown page (#325) |
| **1.8.3** | 2026-10-30 | 1.0 | Fixes: saved shapes in shared files are checked against every key in any grant order (#312; a write that 1.8.2 accepted by mistake is now refused, naming the shape, key and column); `applyChanges` on a table with `sortedBy` rewrites the file in order instead of failing (#310); `portableHtml()` puts the publisher add-on inline (#308; copies made by 1.8.0 to 1.8.2 need making again to verify offline) |
| **1.8.2** | 2026-10-28 | 1.0 | Fix (browser reader): `access.visibleColumnGroups` |
| **1.8.1** | 2026-10-26 | 1.0 | Security: the .NET library refuses Brotli on runtimes before the CVE-2026-111497 fix (.NET 10.0.14, 11.0.0-rc.3). The viewer shows for every file whether it is signed, and says when a file is damaged; `verify()` in the browser reader |
| **1.8.0** | 2026-10-23 | 1.0 + writer feature `edit-limits` (only in files with limits per key) | Whole-file checks (`verify()`, `jazmin check`); batch writes and transactions (`beginAppend()`, `openWriter()`); readers kept open (`changed()`, `refresh()`, `JazminReaderCache`); `write({ regroup: true })`; opening fast after many appends, in the browser too; publisher signatures (`verifyPublisher`, `jazmin verify`, the viewer's bar), certified results once SmithSoft's certification service launches; limits per key on what a key may send back. Security: Brotli and CVE-2026-111497 (Node.js 22.23.4, 24.22.1 or 26.12.1 or later). Fixes: upserts where the last row for a key wins, Windows opens while a file is replaced, .NET disposing a reader twice and `Storage()` |
| **1.7.12** | 2026-12-25 | 1.0 | Security: the 1.8.11 fix for a file that a new version takes the place of; .NET on macOS keeps the owner and group; `rotateKey` writes every byte. **The last 1.7 release** |
| **1.7.11** | 2026-12-20 | 1.0 | Security: the 1.8.8 fix for masks whose column group has other columns |
| **1.7.10** | 2026-12-19 | 1.0 | Security: the 1.8.7 fix for unlock tokens. If you cancelled a token with `append`, run `compact` or `update` on the file once |
| **1.7.9** | 2026-12-19 | 1.0 | Security: the 1.8.6 fix for columns masked in some rows only. If you update such files, write them again once with `update` or `compact` |
| **1.7.8** | 2026-12-19 | 1.0 | Security, as in 1.8.5: Node.js 26 needs 26.15.1 or later; repeated column names, and in JavaScript an empty key or password, are refused |
| **1.7.7** | 2026-10-31 | 1.0 | The 1.8.4 fix for #325 |
| **1.7.6** | 2026-10-30 | 1.0 | The 1.8.3 fixes for #312 and #310 |
| **1.7.5** | 2026-10-28 | 1.0 | Fix (browser reader): `access.visibleColumnGroups` |
| **1.7.4** | 2026-10-26 | 1.0 | Security: the .NET guard against the Brotli flaw, as in 1.8.1 |
| **1.7.3** | 2026-10-23 | 1.0 | Security: the guard against the Node.js Brotli flaw (CVE-2026-111497) from 1.8.0, for those staying on 1.7 (Node.js 22.23.4, 24.22.1 or 26.12.1 or later). 1.7.x has security fixes until 31 January 2027 |
| **1.7.2** | 2026-10-20 | 1.0 | Security fix (JavaScript): `grantAccess()` no longer widens a key it grants again (it dropped the key's expiry, online mode, label and file groups); if you re-granted keys with 1.7.1 or earlier, check them in `reader.access.grants`. A clear error for an owner key that isn't on the curve, in every library |
| **1.7.1** | 2026-10-17 | 1.0 | Fixes (viewer): the npm package's viewer has its icons, manifest and offline files; page tabs follow `jazmin.navigate()`. `estimate()` in the browser reader |
| 1.7.0 | 2026-10-16 | 1.0 | Long reads and rewrites report progress and can be stopped; `estimate()` before a read; reading last first (`reverse: true`); sort orders that ignore case or compare numbers by value; large rewrites in bounded memory; a smaller browser script in parts; in shared files, stored files locked behind a password or a key service's 2FA, and masked columns the viewer reveals one value at a time; `list: false` and actions by file group; documents that need the internet (`package.online`); document pages, shown as tabs (`package.pages`) |
| 1.6.2 | 2026-10-15 | 1.0 | Fix (JavaScript): a sorted index on a column with more than about 8 million distinct values in no particular order ("Map maximum size exceeded") |
| 1.6.1 | 2026-10-15 | 1.0 | Fix: applying a change file to a shared file of several tables checks the sender against the table the document edits; sample key service without the owner key; two-factor demo |
| 1.6.0 | 2026-10-14 | 1.0 | Change a file you have in one rewrite: add, rename and remove tables, change indexes and the sort order, re-key across tables (`set` + `where`); links between tables kept in the file and checked; `reader.storage()`; documents read several tables; `fileSubmission()`; `readerFeatures`; .NET LINQ `array.Contains` on .NET 10 |
| 1.5.0 | 2026-10-11 | 1.0 | Export shapes saved in the file, each key seeing only those it can use; JavaScript queries with arrow functions (`from()`) that the indexes answer; exports and shapes in the browser and the viewer; the viewer opens files from disk and shows a filter's first rows at once; a demo gallery and a Blazor sample |
| 1.4.0 | 2026-10-09 | 1.0 + reader feature `nested-columns` | Nested columns (opt-in): lists and objects stored as columns of their fields, filtered with `any`, `all` and `match`; print-ready and editable documents, with change files; text search twice as fast with a third of the memory; lookups as fast as SQLite once warm; Node writes indexed files with half the memory; .NET LINQ compiled once per query shape |
| 1.3.0 | 2026-10-08 | 1.0 | Export shapes across tables (`$from`, `$on`, `$one`); filtered queries decode returned columns only for matching rows; fast long `in` lists; .NET LINQ reads only the columns a query uses, sub-queries once, and JSON columns straight into your types; Node shapes 2–2.6× faster |
| 1.2.0 | 2026-10-08 | 1.0 | Memory-or-speed `priority`; `rotateKey` and `rotateOwnerKey`; .NET `AsQueryable<T>()`; serving embedded files and rendering PDFs; `Jazmin.AspNetCore`; opt-in compact indexes; streaming CSV and XML import; .NET JSON streams and tokens |
| 1.1.0 | 2026-10-06 | 1.0 | Records sent back from phones (submission keys, browser writer, filing service); `columnArrays`; `advise`; `explain` with `analyze`; the `jazmin` CLI; `openUrl`; `compact({ regroup })` |
| 1.0.0 | 2026-10-04 | 1.0 | The first published release |

**The Python package** (`jazmin` on PyPI) has its own version numbers, apart from the libraries'. It reads files of
format 1.0 written by any 1.x release and, since 0.3.0, writes format 1.0 ([Quick Start: Python](Quick-Start-Python)).

| Python package | Date | Format | Highlights |
|---|---|---|---|
| **0.7.0** | 2026-12-25 | reads and writes 1.0 | Security: a file that a new version takes the place of keeps its owner, its group and its access list, on Linux, macOS and Windows; up to 0.6.0 it kept its permissions only. `reader.access` (who a shared file is shared with); a masked column as one column in Arrow output; CSV checked by the same rules as the other libraries; a grant that leaves out its rows or its columns warns |
| **0.6.0** | 2026-12-21 | reads and writes 1.0 | CSV in and out; `grant_access` and `revoke_access`; `rotate_key` and `rotate_owner_key`; the owner's side of online keys and locks (a key service); a masked column as one column; `compact`, and `progress` while writing. Fixes: `update` takes the file's lock (0.3.0 to 0.5.0 could lose rows another program appended meanwhile); a key's limit is kept, as in 1.8.9; a new file is flushed to storage; long `in` lists are fast |
| **0.5.0** | 2026-12-20 | reads and writes 1.0 | Writes pandas and Arrow tables as they are; `update` also changes tables, links, sort orders, indexes, nested fields, embedded files, settings, saved shapes, locks and masks, and reports progress; compact indexes. Fixes text lookups in some files with compact indexes. Security: the 1.8.8 fix for masks (0.3.0 and 0.4.0 needed it for new files) |
| **0.4.0** | 2026-12-19 | reads and writes 1.0 | Changes files shared with access keys: `update` grants and revokes keys, `append` grants them; `append` stores and removes embedded files and gives nested columns new fields; both keep embedded files, settings, saved shapes, locks and masked columns |
| **0.3.0** | 2026-12-19 | reads and writes 1.0 | Writes files: plain, encrypted or shared with access keys, with indexes, several tables and embedded files; `update`, `append` and change files; online keys, locks and masked columns; export shapes to JSON and XML; `to_arrow()`; publisher signatures checked |
| 0.2.0 | 2026-12-15 | reads 1.0 | Reads files shared with access keys (signature, digests and expiry checked) and embedded files, whole or in part |
| 0.1.0 | 2026-12-15 | reads 1.0 | The first release: files with no key, a key or a password; filters that use statistics and indexes; rows as dicts with Python's types; `to_pandas()`; wheels for Linux, Windows and macOS |

**The Java library** (`za.co.smithsoft:jazmin` on Maven Central) has its own version numbers too. It reads and writes
format 1.0 ([Quick Start: Java](Quick-Start-Java)).

| Java library | Date | Format | Highlights |
|---|---|---|---|
| **0.2.0** | 2026-12-25 | reads and writes 1.0 | CSV in and out with no Arrow library (`reader.exportCsv`, `Jazmin.csvColumns`, `writer.csv`, `upsertCsv`); new keys for a file (`Jazmin.rotateKey`, `Jazmin.rotateOwnerKey`); a masked column as one column (`new Query().maskedAsOne()`). Security: a file that a new version takes the place of keeps its owner, its group and its access list (on Windows, two `icacls` runs per replace). A `select` that names a column twice is refused |
| **0.1.0** | 2026-12-22 | reads and writes 1.0 | The first release, for Java 22 and later with no other library: reads rows as Arrow streams or as JSON and XML in export shapes, filters, stored files, locks, masked columns and publisher signatures; writes new files, appends and updates, also for files shared with access keys; change files; who a shared file is shared with. The jar has the core inside for Linux, macOS and Windows |

Releases before 1.0.0 (0.1–0.3) wrote pre-release draft formats. Current readers refuse those files with *"This file
uses a pre-release JAZMIN draft format"*: write them again from their source data.

## Can this version read that file?

| File written by | Read by 1.0.x | Read by 1.1.x | Read by 1.2.x | Read by 1.3.x | Read by 1.4.x | Read by 1.5.x | Read by 1.6.x | Read by 1.7.x | Read by 1.8.x |
|---|---|---|---|---|---|---|---|---|---|
| 1.0.x | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| 1.1.x | ✔ (owner-only extras skipped) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| 1.2.x to 1.5.x, default options | ✔ | ✔ (reads and appends) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| 1.2.x to 1.5.x with `compactIndexes: true` | ✘ refused, naming `index-deltas` | ✘ refused, naming `index-deltas` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| 1.4.x and 1.5.x with nested columns | ✘ refused ("unknown type") | ✘ refused ("unknown type") | ✘ refused ("unknown type") | ✘ refused ("unknown type") | ✔ | ✔ | ✔ | ✔ | ✔ |
| 1.5.x with saved shapes | ✔ (no shapes) | ✔ (no shapes) | ✔ (no shapes) | ✔ (no shapes) | ✔ (no shapes) | ✔ | ✔ | ✔ | ✔ |
| 1.7.x with other text orders, `list: false`, actions by file group, `keyService` or `online` | ✔ (the order's plain part; the settings ignored) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ | ✔ |
| 1.7.x with locked files | ✔ (locked files refused; **don't append**) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ | ✔ |
| 1.7.x with masked columns | ✔ (masked columns never shown) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ | ✔ |
| 1.8.x with limits per key on what a key may send back | ✔ (every key; the document takes no changes) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x) | ✔ (as 1.0.x; change files refused) | ✔ (as 1.4.x) | ✔ (as 1.4.x) | ✔ (as 1.4.x; refuses to change the file) | ✔ |

1.3.0 adds nothing to the format: 1.2.0 reads the files it writes, and it reads 1.2.0's (tested with the published
packages).

**Which versions read a file:** from 1.6.0, `reader.readerFeatures` (.NET `reader.ReaderFeatures`) lists the
reader features a file needs, such as `index-deltas` or `nested-columns`, and `jazmin inspect` prints them. An empty
list means every 1.x release reads it.

1.4.0 adds one reader feature, `nested-columns`, which only files with nested columns use. Every other file it writes is
read by 1.3.0 with the same tables, rows and embedded files (tested with the published npm and NuGet 1.3.0 on every
interop variant, written by both libraries and the browser writer). A file's new document settings (file `actions`,
`package.pdf`, `package.edit`) are ignored by 1.3 and older, which leave them out if they append to the file, update
or compact it: rewrite such files with 1.4.

1.5.0 adds nothing a reader must understand. Saved export shapes are a new optional member of the file directories,
which 1.0 to 1.4 skip: the published npm 1.4.0 reads all 46 interop fixtures exactly as 1.5.0 does, with every key,
including the files with saved shapes written by both libraries (which NuGet 1.4.0 reads too). 1.4 and older leave the
shapes out when they append to, update or compact such a file: rewrite it with 1.5, or add the shapes again.

1.6.0 adds nothing a reader must understand. Links between tables are names in the file's metadata (`jazmin.links`),
which 1.0 to 1.5 read as ordinary metadata: every published npm release from 1.0.0 to 1.5.0 reads a 1.6 file with
links, added, renamed and re-keyed tables and a new sort order exactly as 1.6.0 does (NuGet 1.5.0 too), and keeps the
links when it appends, updates or compacts. The published npm 1.5.0 reads all 46 interop fixtures exactly as 1.6.0.

1.7.0 adds nothing a reader must understand, and reads every earlier file. The published npm and NuGet 1.6.2 read a 1.7
file of each new kind as their users expect (other text orders, the new package settings, stored-file options, locked
files, and masked columns for an access key and for the owner): a locked file is refused, and masked values are never
shown. What older releases must not do is **change** some of these files:

- **Don't append to a file with locked files with 1.0 to 1.6.** They don't check writer features (below), so they
  would write the file without its locks, and the locked files' keys would be lost (1.7 says so, and
  `update({ removeFiles })` takes them out). Their `update` and `compact` fail without changing the file.
- **Their rewrites of a file with masked columns hide those columns from keys:** keys lose them, and never get them
  unmasked. The owner keeps the values.
- **Their rewrites leave out the newer settings they don't know:** `keyService`, `online`, `list`, actions by file
  group (every group gets the first group's), and the rest of a `sort` order beyond its plain part (appends drop that
  too).

Change such files with 1.7.

**1.8.0** adds nothing a reader must understand, and reads every earlier file. Whole-file checks, batch
writes, the reader cache and `regroup` change nothing in the file: a batch is byte for byte what `append()` writes for
the same rows. One new setting matters to older releases: **limits per key** on what a key may send back
([Different keys, different changes](Embedded-Files-and-Documents#different-keys-different-changes-new-in-180)).
While any grant has a limit, the file stores the document's settings as `package.editByKey` and names the writer
feature `edit-limits`, so 1.0 to 1.7.2 can't apply more than a key is allowed: they read the file with every key but
find no `edit`, so their `applyChanges` refuses ("doesn't take changes") and their viewers offer no editing. 1.7.x
refuses to change such a file; a rewrite by 1.0 to 1.6.2 leaves a document that takes no changes, or keys that may
send nothing until granted again (`editLost`). Checked against the published npm and NuGet 1.4.0, 1.6.2 and 1.7.2.
Files without limits are written exactly as before.

- **Optional additions** go into the file as new catalog fields that older readers ignore, so files stay readable
  backwards.
- **Anything a reader must understand** is announced as a *reader feature* in the file. A reader that doesn't know a
  feature refuses the file with a message naming it: *"This file needs the 'x' feature, which this JAZMIN reader does not
  support"*. The fix is to upgrade. The features so far are `index-deltas` (compact indexes, 1.2) and
  `nested-columns` (nested columns, 1.4).
- **Writers refuse to modify a file with a feature they don't support,** so an older writer can't damage a newer file.
- **Writer features** (1.7.0) name what a writer must understand to change a file, though readers need not: the first
  are `file-locks` and `masked-columns`; 1.8.0 adds `edit-limits`. From 1.7, `append`, `update`, `compact` and
  `rotateKey` refuse a file with a writer feature they don't know, and `reader.writerFeatures` (.NET `WriterFeatures`)
  lists them. 1.0 to 1.6 don't check them, hence the advice above.
- **Use compact indexes once every reader of your files is on 1.2.** They are off by default until 2.0.
  `update(path, { compactIndexes: false })` turns them off again for an existing file.

## New in each version

| Feature | Since |
|---|---|
| Core format: chunks, statistics, sorted and trigram indexes, encryption, access control, expiry, embedded files, several tables, append and compact, export shapes, browser reader and viewer | 1.0 |
| Submission keys and writing files in the browser ([Sending Records Back](Sending-Records-Back)) | 1.1 |
| `columnArrays()` for charts | 1.1 |
| `explain(filter, { analyze: true })` | 1.1 |
| `reader.advise()` and `jazmin advise` | 1.1 |
| The `jazmin` command-line tool | 1.1 |
| `JazminBrowser.openUrl()` (range requests) | 1.1 |
| `compact({ regroup: true })` | 1.1 |
| `reader.writtenAt`, `access.groupColumns` | 1.1 |
| Browsers refuse a shared file's owner key | 1.1 |
| `priority: 'memory' \| 'balanced' \| 'speed'` | 1.2 |
| `rotateKey()` / `JazminFile.RotateKey` | 1.2 |
| `rotateOwnerKey()` / `JazminFile.RotateOwnerKey` | 1.2 |
| .NET `reader.AsQueryable<T>()` | 1.2 |
| `serveFiles`, `createFileHandler`, `renderPdf`, `documentPolicy` (Node) | 1.2 |
| `Jazmin.AspNetCore`: `MapJazminFiles` | 1.2 |
| `compactIndexes` (opt-in; readers need 1.2) | 1.2 |
| `importCSVFile` / `importXMLFile` and .NET `FromCsvFile` / `FromXmlFile` at any size | 1.2 |
| .NET `JazminJsonStream` and `JazminJsonReader` | 1.2 |
| Viewer: fonts and media from a package's allowed origins | 1.2 |
| Export shapes across tables: `$from`, `$on`, `$one` ([Export Shapes](Export-Shapes#nest-rows-from-other-tables-130)) | 1.3 |
| Long `in` lists checked with a hash set | 1.3 |
| Filtered queries decode the columns they return only for matching rows | 1.3 |
| .NET LINQ reads only the columns the whole query uses | 1.3 |
| .NET JSON columns read straight from UTF-8 into typed members | 1.3 |
| .NET LINQ sub-queries inside lambdas read once (decorrelation) | 1.3 |
| [Nested columns](Nested-Columns): `list` and `object` columns (opt-in; readers need 1.4) | 1.4 |
| Filters `any`, `all` and `match` on nested columns; .NET LINQ conditions on them | 1.4 |
| Nested fields added by appending | 1.4 |
| Statistics of the fields inside nested columns: `any` and `match` skip chunks | 1.4 |
| .NET: a query that reads one chunk decodes it at once (lookups 0.70 → 0.60 ms) | 1.4 |
| .NET LINQ: a query's in-memory part compiled once per shape | 1.4 |
| `{ column: null }` for json and binary columns | 1.4 |
| Print-ready documents: file `actions`, page settings (`package.pdf`), a print mode, `renderImage`, `portableHtml` ([Embedded Files and Documents](Embedded-Files-and-Documents)) | 1.4 |
| Editable documents: `package.edit`, change files, `writeChanges` / `applyChanges` and .NET `JazminFile.WriteChanges` / `ApplyChanges` | 1.4 |
| Text search reads only the parts of the trigram index it needs, and scans for common words | 1.4 |
| A query that needs a few rows of a chunk decodes only those rows (Node, the browser reader; .NET reads only as far as them) | 1.4 |
| Node writes indexed files with about half the memory | 1.4 |
| Export shapes: `priority: 'speed'` collects unsorted groups in batches of 1,000,000 rows | 1.3 |
| [Export shapes saved in the file](Export-Shapes#save-shapes-in-the-file-150), listed per key; `jazmin query --shape` | 1.5 |
| [Queries with arrow functions](Reading-and-Querying#queries-with-arrow-functions-150): `from(reader).where((t) => …)`, in Node and the browser | 1.5 |
| Browser reader and viewer: JSON, CSV and XML exports, export shapes, progress and Stop on long reads | 1.5 |
| Viewer: opened from disk, in your page's iframe, or passed a file by your page (`jazmin:open`, `jazmin:filter`) | 1.5 |
| Files as scripts for pages opened from disk: `portableScript`, `jazmin script`, `JazminBrowser.openScript` / `scriptBytes` | 1.5 |
| A Blazor WebAssembly sample: the .NET library and LINQ in the browser (unencrypted files) | 1.5 |
| [`fileSubmission()`](Sending-Records-Back#filing-with-the-library-160): the filing rules as library API, with a dry run (.NET `JazminFile.FileSubmission`) | 1.6 |
| [Documents read every table](Several-Tables#documents-that-read-several-tables-160): `jazmin.tables`, the `table` option; `renderPdf` `tableFilters` | 1.6 |
| [`reader.storage()`](Updating-Appending-and-Compacting#is-compacting-worth-it-storage-160): is compacting worth it (.NET `reader.Storage()`) | 1.6 |
| `reader.readerFeatures`: the reader features a file needs, so a tool can say which versions read it; `jazmin inspect` shows them | 1.6 |
| The owner's grant list gives each key's extra file groups (`grants[i].files`, .NET `JazminGrantInfo.Files`) | 1.6 |
| Shared files with many chunks: a full read uses about a third less memory (JavaScript) | 1.6 |
| [Change an existing file's indexes and sort order](Updating-Appending-and-Compacting#changing-indexes-and-the-sort-order-160): `update({ indexes, sortedBy })`, .NET `JazminUpdate.Indexes` / `SortedBy` | 1.6 |
| [Add, remove and rename tables](Several-Tables#adding-removing-and-renaming-tables-160) in an existing file: `addTables`, `removeTables`, `renameTables` | 1.6 |
| [Links between tables](Several-Tables#links-between-tables-160), kept in the file and checked: `links`, `reader.checkLinks()` (.NET `Links`, `CheckLinks()`) | 1.6 |
| [Change several tables in one rewrite](Several-Tables#changing-several-tables-at-once-160), and `set` + `where`: re-key across tables | 1.6 |
| [Progress and Stop on long reads](Reading-and-Querying#progress-and-stop-on-long-reads-170): `onProgress` and `signal`, `countAsync` (.NET `Progress`, `CancellationToken`) | 1.7 |
| [Progress and Stop for rewrites](Updating-Appending-and-Compacting#progress-and-stop-for-rewrites-170): `write`, `update`, `compact` | 1.7 |
| [`reader.estimate()`](Reading-and-Querying#before-a-query-runs-estimate-170): what a read would cost, without reading a row | 1.7 |
| [Reading last first](Reading-and-Querying#reading-last-first-reverse-true-170): `reverse: true`, `reverse()`, LINQ `Reverse()` | 1.7 |
| [Text orders that ignore case or compare numbers](Updating-Appending-and-Compacting#text-orders-that-ignore-case-or-compare-numbers-170): `{ column, nocase, natural }`, `reader.sort` | 1.7 |
| [Large rewrites in bounded memory](Tuning-Speed-and-Memory#large-rewrites-in-bounded-memory-170): sorted indexes through temporary files | 1.7 |
| [The browser script in parts](Viewer-and-Browser#only-what-a-page-uses-170): a core and add-ons; the viewer loads only what it uses | 1.7 |
| [`list: false` and actions by file group](Embedded-Files-and-Documents#actions-by-file-group-170) | 1.7 |
| [Locked stored files](Embedded-Files-and-Documents#locked-files-a-password-or-2fa-as-well-as-the-key-170): `locks`, `lock`, `unlock()`, `issueFileUnlockToken`, in both libraries, the browser and the viewer | 1.7 |
| [Key services for locks](Time-Limited-Access#key-services-for-locked-files-and-masked-columns-170): `keyService`, `listFileUnlockTokens`, the viewer's Sign in at … | 1.7 |
| [Masked columns](Masked-Columns): `mask`, `reader.masked`, `package.masks`, exports masked unless asked, `update({ masks })` | 1.7 |
| [Documents that need the internet](Embedded-Files-and-Documents#documents-that-need-the-internet-170): `package.online` | 1.7 |
| [Document pages](Embedded-Files-and-Documents#document-pages-several-pages-as-tabs-170): `package.pages` as tabs, `package.files`, a file's `page` in shared files | 1.7 |
| `reader.writerFeatures`: append, update, compact and `rotateKey` refuse a file with a writer feature they don't know | 1.7 |
| [`reader.verify()` and `jazmin check`](Security-Model#checking-a-whole-file-verify-new-in-180): every section checked; `{ quick: true }` for plain files | 1.8 |
| [Batch writes and transactions](Updating-Appending-and-Compacting#batch-writes-and-transactions-new-in-180): `beginAppend()`, `openWriter()` (.NET `BeginAppend`, `OpenWriter`) | 1.8 |
| [Readers kept open](Server-Side#readers-kept-open-new-in-180): `changed()`, `refresh()`, `JazminReaderCache` | 1.8 |
| [`write({ regroup: true })`](Access-Control#rows-that-arrive-mixed-regroup-new-in-180) (.NET `Regroup`) for shared files whose partitions arrive mixed | 1.8 |
| Chunk directories read when a query first needs them: opening fast after many appends, in Node, .NET, the browser reader and the viewer | 1.8 |
| [Publisher signatures](Verified-Publishers): `verifyPublisher`, `jazmin verify`, the viewer's bar (certified results once SmithSoft's certification service launches) | 1.8 |
| [Limits per key on what a key may send back](Embedded-Files-and-Documents#different-keys-different-changes-new-in-180): a grant's `edit` | 1.8 |

## Behaviour changes to know about

**1.8.12**
- **Allowed origins checked on read:** a viewer or server that renders a file written somewhere else now drops any
  `package.allowedOrigins` entry that is not exactly an `https` origin, instead of putting it in the page's
  Content-Security-Policy. Files written by the JavaScript and .NET libraries are unaffected, since the writer already
  refused such entries. See [Embedded files and documents](Embedded-Files-and-Documents) and the
  [advisory](https://github.com/SmithSoft-Studios/JAZMIN/security/advisories/GHSA-vj7r-v8fm-79m7).

**1.8.11 (and Python 0.7.0)**
- **Replacing a file:** where a file cannot be given what protects it, its new version is written into it, and it is
  not replaced in one step. On Windows, JavaScript runs the system's `icacls` once for each replace (about 22 ms) and
  Python twice (about 35 ms); on Linux they start `getfacl` or `ls` (under a millisecond). .NET asks the system
  itself. `append` replaces no file.
- **Text that is not what it says is refused:** CSV, XML and JSON that are not UTF-8, values that are not of their
  column's type, and a `select` that names a column twice. The [CHANGELOG](https://github.com/SmithSoft-Studios/JAZMIN/blob/v1.8.11/CHANGELOG.md) has the full list.

**1.8.0**
- **Upserts:** when one call gives a key more than once, only the last row is stored (`append()` stored every row up to
  1.7.2; files written then keep those rows until the key is upserted again). Decimal keys match by value, an empty key
  replaces the rows with an empty key, and in JavaScript `NaN`, `Infinity` and `-Infinity` are each a key of their
  own. See [Updating](Updating-Appending-and-Compacting#rules-and-guarantees).
- **Brotli** (CVE-2026-111497): the JavaScript library refuses to decompress Brotli on a Node.js release without the
  fix (`JAZMIN_ALLOW_BROTLI=1` for builds with it backported), and both libraries refuse change files and submissions
  that use Brotli. See [Security Model](Security-Model#brotli-and-cve-2026-111497-new-in-180).
- A damaged chunk directory is reported by the first query that reads it, with the same format error, instead of by
  `open`. `explain({ analyze: true })` of a reader's first query counts the directories it reads.
- On Windows, `open`, `openAsync` and `inspect` (.NET `Open`, `OpenAsync`, `Inspect`) try again for about 0.1 s
  while a file is being replaced, so a path that really is missing is reported that much later.
- .NET: disposing a reader twice no longer closes the file under its other tables' readers, and a disposed reader's
  `OpenTable()` throws `ObjectDisposedException`. `reader.Storage()` measures the version the reader opened, as
  JavaScript does, instead of counting bytes another writer appended since as unused.
- The browser reader throws `JazminFileChangedError` for a file that changed on disk after it was opened; the viewer
  says so, with **Open again**.

**1.7.0**
- Append, update, compact and `rotateKey` refuse a file with a writer feature the library doesn't know; reading is
  unchanged.
- .NET: the token passed to `FindAsync` now also stops a read inside a batch.
- .NET: package settings of the wrong type (a damaged file) are left out, as other settings are, instead of making
  `reader.Package` throw.

**1.5.0**
- Saved shapes are left out when 1.4 or older appends to a file, updates or compacts it.
- .NET `JazminWriter.Create` checks its options before it opens the file: a refused option leaves an existing file as it
  was. In both libraries, a writer refused after it opened its file removes it, and a refused append leaves the file as
  it was.

**1.4.0**
- A file's new document settings are left out when 1.3 or older appends to the file, updates or compacts it.
- `explain()` may report `'scan'` for a text search where it reported `'index'`: when the word is in most rows, the
  reader scans. The rows are the same.
- A query that reads a few rows of a chunk reads each column only as far as those rows, so damage further on in the
  chunk is not seen by that query. Reading every row still checks every value.
- `{ "column": null }` (and `ne` null) filters work for json and binary columns; before, both libraries refused them.

**1.2.0**
- Readers refuse a file whose own JSON repeats a name (neither library writes one).
- .NET `ToXml` declares UTF-8.
- New files with `sortedBy` have no `sorted` index on their first sort column: chunk statistics already find its values,
  and readers never used it. Files are smaller as a result.

**1.1.0**
- **Upgrade if you write decimals from JavaScript:** 1.0.0 could damage decimals of more than about 20 digits.
- Browsers (the viewer and the browser reader) refuse a shared file's owner key.

## Deprecated, removed in 2.0

| Deprecated | Use instead | Why |
|---|---|---|
| Getting a key's secret with `toString()` / `ToString()` | `export()` / `Export()` | A key put into a log line or error message prints its full secret. From 2.0, `toString()` won't print it; an access key prints only its id |
| The reader's clock option (JS `now`, .NET `JazminReadOptions.Now`) | Nothing: expiry uses the system clock | Setting it back lets an expired key open the file |

.NET reports `CS0618` where the clock option is used; TypeScript-aware editors strike both through.

## Platforms

| Library | Needs |
|---|---|
| `@smithsoft-studios/jazmin` | Node.js 22.23.4, 24.22.1 or 26.15.1 or later (below); ES modules; no dependencies |
| `@smithsoft-studios/jazmin/browser` | Chrome 103, Firefox 113, Safari 16.4 or later for compression; `https://` or `localhost` for encryption |
| `Jazmin` | .NET 10; 10.0.14 or later to read Brotli files (below); no third-party dependencies |
| `Jazmin.AspNetCore` | ASP.NET Core 10 |

**Security note, Node.js 26.** Use 26.15.1 or later with every JAZMIN version: earlier 26.x releases have a critical flaw
in `JSON.parse` (CVE-2026-143945) that the JSON text in a file could reach. See [Security Model](Security-Model#nodejs-26-and-cve-2026-143945).

**Security note, Node.js and Brotli (1.8.0 and 1.7.3).** Node.js 22.23.4, 24.22.1 and 26.12.1 fix a flaw in the Brotli
decoder (CVE-2026-111497) that a file made to exploit it can reach; 20.x and older, 23.x and 25.x never will. From
1.8.0 and 1.7.3 the package names those releases as the Node.js it supports, so npm warns on others, and the library refuses to
decompress Brotli on a release without the fix. Files written with deflate (the default) are not affected, nor are the
browser reader and the viewer. **.NET:** Microsoft fixed the same flaw in .NET 10.0.14 (and 8.0.33, 9.0.22, 11.0.0-rc.3)
on 25 October 2026; from 1.8.1 (and 1.7.4) the .NET library refuses Brotli on an earlier runtime. See [Security Model](Security-Model#brotli-and-cve-2026-111497-new-in-180).

## Supported versions

Security fixes go into the latest minor release: currently **1.8.x**. **1.7.12** (25 December 2026) is the last
release of 1.7.x: no more fixes follow, so upgrade to 1.8. 1.6.x, 1.5.x, 1.4.x, 1.3.x, 1.2.x, 1.1.x and 1.0.x users should upgrade to 1.8: the same
file format, and no breaking changes. See [Security Model](Security-Model) for how to report a problem.

The full history is in the repository's
[CHANGELOG](https://github.com/SmithSoft-Studios/JAZMIN/blob/main/CHANGELOG.md).
