# Updating, Appending and Compacting

A JAZMIN file is written once, then changed in one of two ways:

| | `update()` (rewrite) | `append()` | `compact()` |
|---|---|---|---|
| What it does | Streams the file into a new version with the changes, then swaps it in atomically | Adds the changes to the end of the file; existing bytes are never touched | Rewrites the file, dropping deleted and replaced rows |
| Cost | The whole file | The size of the change | The whole file |
| Change one section of a 1.37M-row file | 2.7 s | **63 ms** | — |
| Insert or replace in the middle of a `sortedBy` file | Yes | No: appended rows, upserts included, must sort after the existing rows | — |
| Deleted or replaced rows | Removed | Marked deleted, skipped by readers | Removed |
| Revoke access, or narrow a grant | Yes (fresh secrets) | No | Yes (fresh secrets) |
| File size | Minimal | Grows with every append | Back to minimal |
| Readers with the file open | Keep the version they opened | Keep working | Keep the version they opened |

Use `update()` for occasional changes, and `append()` for frequent ones, with a `compact()` now and then (or
`autoCompact` to do it for you).

## Changes you can make

| Change | JavaScript | .NET (`JazminUpdate` / `JazminAppend`) |
|---|---|---|
| Add rows | `insert: [rows]` | `Insert = [rows]` |
| Replace rows with the same key, or add them | `upsert: [rows], keyColumns: ['id']` | `Upsert = [rows], KeyColumns = ["id"]` |
| Remove rows | `delete: { status: 'void' }` (any filter) | `Delete = JazminFilter.Eq("status", "void")` |
| Change columns on the rows a filter matches (next release, update only) | `set: { status: 'paid' }, where: { id: 7 }` | `Set = ..., Where = JazminFilter.Eq("id", 7)` |
| Change several tables in one rewrite (next release, update only) | `tables: { transactions: { ... } }` ([Several Tables](Several-Tables#changing-several-tables-at-once-next-release)) | `Tables = ...` (`JazminTableChanges`) |
| Change metadata (merged in) | `metadata: { ... }` | `Metadata = new JsonObject { ... }` |
| Add or remove embedded files | `addFiles`, `removeFiles` | `AddFiles`, `RemoveFiles` |
| Grants (access-controlled files) | `grant`, `revoke` (update only) | `Grant`, `Revoke` (update only) |
| Which table | `table: 'lines'` | `Table = "lines"` |

## All three, step by step

```js
import { append, compact, open, update, write } from '@smithsoft-studios/jazmin';
import fs from 'node:fs';

const columns = [
  { name: 'id', type: 'int', nullable: false, index: 'sorted' },
  { name: 'status', type: 'string' },
  { name: 'amount', type: 'decimal' },
];
write('invoices.jzm', Array.from({ length: 10_000 }, (_, i) => ({ id: i + 1, status: i % 50 === 0 ? 'void' : 'open', amount: `${(i % 900) + 100}.00` })), {
  columns,
});
const state = (label) => {
  const r = open('invoices.jzm');
  console.log(label.padEnd(16), `${r.rowCount} rows, ${r.appendCount} appends, ${r.deletedRowCount} deleted waiting,`,
    `${Math.round(fs.statSync('invoices.jzm').size / 1024)} KB, invoice 5000:`, r.find({ id: 5000 }).next().value?.status);
  r.close();
};
state('written');

// A rewrite: one insert, one correction, and the voids removed
console.log(update('invoices.jzm', {
  insert: [{ id: 10_001, status: 'open', amount: '250.00' }],
  upsert: [{ id: 5000, status: 'paid', amount: '600.00' }],
  keyColumns: ['id'],
  delete: { status: 'void' },
}));
state('after update');

// Appends: cheap, for frequent changes
for (let day = 0; day < 5; day++) {
  append('invoices.jzm', {
    insert: [{ id: 10_002 + day, status: 'open', amount: '99.00' }],
    upsert: [{ id: 100 + day, status: 'paid', amount: '100.00' }], // the old version is marked deleted
    keyColumns: ['id'],
  });
}
state('after 5 appends');

const { rowCount, bytesBefore, bytesAfter } = compact('invoices.jzm');
console.log(`compacted: ${rowCount} rows, ${Math.round(bytesBefore / 1024)} KB -> ${Math.round(bytesAfter / 1024)} KB`);
state('after compact');

// In a sortedBy file, appended rows (upserts too) must sort after the existing rows
write('ledger.jzm', [{ id: 1, status: 'open' }, { id: 2, status: 'open' }], { sortedBy: ['id'] });
try {
  append('ledger.jzm', { upsert: [{ id: 1, status: 'paid' }], keyColumns: ['id'] });
} catch (e) {
  console.log(e.message);
}
console.log(update('ledger.jzm', { upsert: [{ id: 1, status: 'paid' }], keyColumns: ['id'] }).updated, 'row corrected by update()');
```

```text
written          10000 rows, 0 appends, 0 deleted waiting, 53 KB, invoice 5000: open
{
  rowCount: 9801,
  inserted: 1,
  updated: 1,
  deleted: 200,
  expiredGrantsRemoved: 0
}
after update     9801 rows, 0 appends, 0 deleted waiting, 51 KB, invoice 5000: paid
after 5 appends  9807 rows, 5 appends, 4 deleted waiting, 53 KB, invoice 5000: paid
compacted: 9807 rows, 53 KB -> 51 KB
after compact    9807 rows, 0 appends, 0 deleted waiting, 51 KB, invoice 5000: paid
Row 2 is out of order for sortedBy [id]. Appended rows must sort after the existing rows; use update() to insert them in the middle
1 row corrected by update()
```

## In .NET

```csharp
using Jazmin;
using Jazmin.Query;

var columns = new[]
{
    new JazminColumn("id", JazminType.Int) { Nullable = false },
    new JazminColumn("status", JazminType.String),
};
using (var writer = JazminWriter.Create("invoices.jzm", columns, new JazminWriteOptions { SortedBy = ["id"] }))
    for (long i = 1; i <= 1000; i++) writer.WriteValues(i, i % 50 == 0 ? "void" : "open");

var updated = JazminFile.Update("invoices.jzm", new JazminUpdate
{
    Upsert = [new Dictionary<string, object?> { ["id"] = 500L, ["status"] = "paid" }],
    KeyColumns = ["id"],
    Delete = JazminFilter.Eq("status", "void"),
});
Console.WriteLine(updated);

var appended = JazminFile.Append("invoices.jzm", new JazminAppend
{
    Insert = [new Dictionary<string, object?> { ["id"] = 1001L, ["status"] = "open" }],
    AutoCompact = new JazminAutoCompact(Appends: 20, DeletedRatio: 0.25), // compact when either is reached
});
Console.WriteLine(appended);

var compacted = JazminFile.Compact("invoices.jzm");
Console.WriteLine($"{compacted.RowCount} rows; {(compacted.BytesAfter < compacted.BytesBefore ? "smaller" : "no smaller")} after compacting");
```

```text
JazminUpdateResult { RowCount = 981, Inserted = 0, Updated = 1, Deleted = 19, ExpiredGrantsRemoved = 0 }
JazminAppendResult { RowCount = 982, Inserted = 1, Updated = 0, Deleted = 0, AppendCount = 1, DeletedRowCount = 0, Compacted = False, ExpiredGrantsRemoved = 0 }
982 rows; smaller after compacting
```

## Rules and guarantees

- **Atomic.** `update()` and `compact()` write a new version next to the file and swap it in. If anything fails, the
  original is untouched and the temporary file is removed. Readers never see a half-written file.
- **Crash-safe appends.** If the process dies during an append, readers ignore the incomplete part and use the previous
  version (`reader.recovered` is `true`); the next append removes it. A failed append (an invalid row, say) leaves the
  file exactly as it was.
- **Memory** is bounded by the size of your changes, not the file. An update that inserted, upserted and deleted a
  274-row section of a 1.37M-row access-controlled file took 3.0 s with a 74 MB process peak in Node.
- **Sorted files stay sorted.** `update()` merges new rows into place; a row whose sort column changes moves. Appended
  rows must sort after the existing ones, and that includes upserts, because the new version of a row is written at
  the end. If you correct older rows often, index the key column instead of declaring `sortedBy`, or correct them with
  `update()`.
- **One writer at a time.** `append`, `update` and `compact` take a lock file (`invoices.jzm.lock`). A second writer
  gets *"Another writer is changing ..."*. If a writer process was killed, delete the stale lock file.
- **Readers see the version they opened,** on Windows too. Open a new reader to see the changes.
  - On Windows, a program holding the file without allowing renames (some editors and backup tools) blocks a rewrite
    with a clear error; the original is untouched.
  - Node on Windows replaces an open file in two quick steps, so for an instant the name is missing; .NET does it in
    one step.
- **Keys:** encrypted and password files need their key or password, and keep their protection. Access-controlled
  files need the **owner** key; an access key gets *"Only the file owner's master key can modify this file"*.

## How big appends get, and when to compact

Each append writes the new rows, a chunk directory for each partition it touched, and a small new header: under 1 KB
on top of the data for a file of 5,000 chunks. The header also lists earlier appends' directories, so what an append
adds grows until the next compaction (the 600th one-row append added 2.2 KB to an encrypted file). Deleted rows keep
their space until `compact()`.

**Pick an `autoCompact` threshold** that suits how often you append and delete: `{ appends: 100 }` keeps both in check
for most uses, and `{ deletedRatio: 0.25 }` compacts when a quarter of the rows are dead.

## Changing indexes and the sort order (next release)

`update()` and `compact()` change an existing file's indexes and sort order in one rewrite that keeps everything else:
rows, keys and grants, embedded files, saved shapes, the document and metadata.

```js
// not run: in the next release
update('orders.jzm', { key, indexes: { customer: ['sorted', 'trigram'], note: 'trigram', city: [] } }); // columns not named keep theirs
update('orders.jzm', { key, sortedBy: ['customer', 'date'] });                                        // null for no order
```

```csharp
// fragment: in the next release
JazminFile.Update("orders.jzm", new JazminUpdate
{
    Key = key,
    Indexes = new Dictionary<string, IReadOnlyList<JazminIndexKind>> { ["customer"] = [JazminIndexKind.Sorted, JazminIndexKind.Trigram], ["city"] = [] },
    SortedBy = ["customer", "date"],   // [] for none
});
```

- **Sorted** indexes find values, lists and ranges; **trigram** (text search) indexes find text a value contains, in
  text columns. The first sort column needs no sorted index: the order finds its values. A column the file stops being
  sorted by gets a sorted index, so lookups on it stay fast.
- **A new sort order** is applied within a memory budget: up to `sortRunRows` rows (10,000, 25,000 or 100,000, by
  `priority`) at a time, more through temporary files locked with a key made for them and deleted afterwards. Rows
  with equal sort values keep their order.
- **Cost on 1,000,000 rows:** an index added or removed costs about a plain rewrite (1.4–2.5 s, against 1.7–2.2 s); a
  new sort order about three times that (5.4–6.1 s in JavaScript, 6.6–6.9 s in .NET), because every row is read and
  written twice. Three runs each, Node 24 and .NET 10 on a 12th-gen Intel i7.

## Is compacting worth it? `storage()` (next release)

`reader.storage()` (.NET `reader.Storage()`) shows how a file's bytes are used: what compacting would give back, and
why. It reads only the file's directories, never its rows; a shared file needs its owner key.

```js
// not run: in the next release
const r = open('statements.jzm', { key: owner });
const s = r.storage();
r.close();
s.unusedBytes;   // bytes the current version no longer uses (headers appends replaced, files replaced or removed)
s.deletedRows;   // rows deleted or replaced by appends, still stored; s.deletedBytes estimates their bytes
s.appendCount;   // appends since the last full write
s.tables;        // per table: rows, deletedRows, chunks, rowsPerChunk, indexes [{ column, kind, segments }]
```

```csharp
// fragment: in the next release
using var r = JazminReader.Open("statements.jzm", new JazminReadOptions { Key = owner });
var s = r.Storage();   // FileBytes, UsedBytes, UnusedBytes, DeletedRows, DeletedBytes, AppendCount, Tables
```

- **A file written in full** has 0 unused bytes.
- **Index segments:** one after a full write, and one more per append. A lookup reads every segment; `compact()`
  merges them.
- **Rows per chunk:** each append adds small chunks. In a shared file, `compact({ regroup: true })` merges them.
- **Cost:** 0.1 ms on a 1,000,000-row file; 3 ms after 200 appends; 31 ms (JavaScript) or 14 ms (.NET) for a shared
  file of 250,000 rows in 1,000 partitions.

## Access-controlled files

- **New grants** can be added with `append`, and existing ones widened.
- **Revoking or narrowing** (fewer partitions or groups, an earlier expiry, offline to online) needs `update()` or
  `compact()`, because only a full rewrite re-locks the file with fresh secrets. `append` refuses with *"The grant for
  … is narrower than before"*.
- **Expired grants** are dropped by every rewrite.
- **Regrouping:** each append starts new chunks for the partitions it touches, so after a year of small syncs a
  person's rows sit in hundreds of tiny chunks. `compact({ key, regroup: true })` (.NET
  `JazminFile.Compact(path, owner, regroup: true)`) writes each partition's rows together. A simulated year (50 people,
  3 syncs a day, 150,000 rows):

| | Compacted | Compacted with `regroup` |
|---|---:|---:|
| File | 7,241 KB, 37,500 chunks | **538 KB, 50 chunks** |
| One person's rows (3,000) | 125 KB read, 23 ms | **10 KB read, 2 ms** |

Regrouping needs a file without `sortedBy`, or one sorted by the partition column first. `reader.advise()` suggests it
when partitions are spread out.
