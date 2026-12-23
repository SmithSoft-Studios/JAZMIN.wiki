# Access Control: One File, Many Keys

Send one file to many people, and let each person read only their part. An access-controlled file has one **owner
key** (`jzk1-...`) and any number of **access keys** (`jza1-...`). Each access key opens only what it was granted:

- **Partitions:** the rows sharing a value of one column (`partitionBy`), such as one client's statement, one branch,
  or one field worker's visits.
- **Column groups:** named sets of columns, such as `pii: ['salary', 'idNumber']`. Every other column is in the
  default group `*`.

| Who | Can read | Can change the file and grant access |
|---|---|---|
| Owner key | Everything, with indexes | Yes, and is the only key that can |
| Access key | Only its granted rows and columns; other rows are simply not there | No |
| Any other key | Nothing | No |

Every access-controlled file is **signed by the owner**. An access key can't produce a file that verifies as the
owner's, and readers reject files whose signature or contents were changed.

```mermaid
flowchart LR
  O["Owner key<br/>(your server)"] -->|writes, signs, grants| F[("statements.jzm")]
  F -->|"jza1 key: rows of ACC-1"| A["Ann's app<br/>sees ACC-1 only"]
  F -->|"jza1 key: rows of ACC-2"| B["Bob's app<br/>sees ACC-2 only"]
  F -->|"jza1 key: all rows + pii"| C["Auditor<br/>sees everything"]
```

## A complete example

```js
import { JazminKey, grantAccess, open, revokeAccess, write } from '@smithsoft-studios/jazmin';

const owner = JazminKey.generate(); // keep in your secret manager: it controls the file
const ann = owner.createAccessKey(); // send ann.export() to Ann over a secure channel
const bob = owner.createAccessKey();
const auditor = owner.createAccessKey();

const lines = [];
for (const account of ['ACC-1', 'ACC-2', 'ACC-3']) {
  for (let n = 1; n <= 4; n++) lines.push({ account, line: n, amount: n * 100, salary: '50000.00', idNumber: `ID-${account}` });
}
write('statements.jzm', lines, {
  key: owner,
  sortedBy: ['account', 'line'], // keeps each partition's rows together: fewer, fuller chunks
  access: {
    partitionBy: 'account',
    columnGroups: { pii: ['salary', 'idNumber'] },
    grants: [
      { key: ann, rows: ['ACC-1'], columns: ['*'], label: 'Ann' }, // columns ['*']: the default group only, no pii
      { key: bob, rows: ['ACC-2'], columns: ['*'], label: 'Bob' },
    ],
  },
});

const view = (who, key) => {
  try {
    const r = open('statements.jzm', { key: key.export() });
    console.log(`${who}: ${r.rowCount} rows (${r.hiddenRowCount} hidden), columns ${r.columns.map((c) => c.name).join(', ')},`,
      `partitions ${r.access.visiblePartitions.join(', ')}, total ${r.columnArrays(null, { select: ['amount'] }).values.amount.reduce((a, b) => a + b, 0)}`);
    r.close();
  } catch (e) {
    console.log(`${who}: ${e.message}`);
  }
};
view('Ann', ann);
view('Bob', bob);
view('Auditor', auditor); // not granted yet

grantAccess('statements.jzm', owner, auditor, { rows: '*', columns: ['*', 'pii'], label: 'Auditor' });
view('Auditor', auditor);

revokeAccess('statements.jzm', owner, bob); // the new version is locked with fresh secrets
view('Bob', bob);

const o = open('statements.jzm', { key: owner });
console.log('Owner:', o.rowCount, 'rows; grants:', o.access.grants.map((g) => `${g.label} rows=${JSON.stringify(g.rows)} columns=${JSON.stringify(g.columns)}`).join('; '));
console.log('Owner: column groups', o.access.groupColumns);
```

```text
Ann: 4 rows (8 hidden), columns account, line, amount, partitions ACC-1, total 1000
Bob: 4 rows (8 hidden), columns account, line, amount, partitions ACC-2, total 1000
Auditor: This key has not been granted access to this file
Auditor: 12 rows (0 hidden), columns account, line, amount, salary, idNumber, partitions ACC-1, ACC-2, ACC-3, total 3000
Bob: This key has not been granted access to this file
Owner: 12 rows; grants: Ann rows=["ACC-1"] columns=["*"]; Auditor rows="*" columns=["*","pii"]
Owner: column groups { '*': [ 'account', 'line', 'amount' ], pii: [ 'salary', 'idNumber' ] }
```

- **`columns: ['*']` versus `'*'`:** the list `['*']` grants the default group only. The string `'*'` grants
  **every** group, including `pii`, and `rows: '*'` grants every partition. In .NET, `Columns = ["*"]` is the
  default group, and `AllColumns = true` and `AllRows = true` (new in 1.8.10) are every group and every partition.
  Always list the groups for people who must not see everything.
- **Say both in every grant.** A grant that leaves out `rows` or `columns` (.NET `Rows`, `Columns`) still opens all
  of them, so a line left out by mistake gives a key the whole file. Since 1.8.10 such a grant warns, once in a
  process: in JavaScript a `DeprecationWarning` with the code `JAZMIN_GRANT_ALL` (`node --throw-deprecation` makes
  it an error in a test run), in .NET a trace warning, and
  `AppContext.SetSwitch("Jazmin.RequireGrantRowsAndColumns", true)` refuses such a grant now. The next major
  version refuses it. Grants a file already has are carried by an update, an append, a compact and a new key with
  no warning.
- **Hidden columns don't exist** for a key that wasn't granted them: they're not in `columns`, and a filter that names
  them is an error (*unknown column*).
- **Hidden rows aren't returned,** and their chunks aren't even decrypted. `hiddenRowCount` says how many there are.
- **Revoking protects new versions only.** Every rewrite uses fresh secrets, so a revoked key can't open the new file.
  A copy of the old file that the person already has stays readable with their old key.

## In .NET

```csharp
using Jazmin;

var owner = JazminKey.Generate();
var ann = owner.CreateAccessKey();
var columns = new[]
{
    new JazminColumn("account", JazminType.String) { Nullable = false },
    new JazminColumn("amount", JazminType.Float),
    new JazminColumn("salary", JazminType.Decimal),
};
var options = new JazminWriteOptions
{
    Key = owner,
    SortedBy = ["account"],
    Access = new JazminAccessOptions
    {
        PartitionBy = "account",
        ColumnGroups = new() { ["pii"] = ["salary"] },
        Grants = [new JazminGrant(ann) { Rows = ["ACC-1"], Columns = ["*"], Label = "Ann" }],
    },
};
using (var writer = JazminWriter.Create("statements.jzm", columns, options))
{
    writer.WriteValues("ACC-1", 100.0, 50000m);
    writer.WriteValues("ACC-1", 200.0, 50000m);
    writer.WriteValues("ACC-2", 300.0, 61000m);
}

// Ann's app receives her key text and opens the file with it
var annKey = JazminAccessKey.Parse(ann.Export());
using (var view = JazminReader.Open("statements.jzm", new JazminReadOptions { AccessKey = annKey }))
{
    Console.WriteLine($"Ann: {view.RowCount} rows, {view.HiddenRowCount} hidden, columns {string.Join(", ", view.Columns.Select(c => c.Name))}");
    foreach (var row in view.Rows()) Console.WriteLine($"  {row["account"]} {row["amount"]}");
}

using (var all = JazminReader.Open("statements.jzm", new JazminReadOptions { Key = owner }))
    Console.WriteLine($"Owner: {all.RowCount} rows, groups {string.Join(", ", all.Access!.ColumnGroups)}, grants {string.Join(", ", all.Access.Grants!.Select(g => g.Label))}");
```

```text
Ann: 2 rows, 1 hidden, columns account, amount
  ACC-1 100
  ACC-1 200
Owner: 3 rows, groups *, pii, grants Ann
```

`JazminFile.GrantAccess(path, owner, new JazminGrant(key) { ... })` and `JazminFile.RevokeAccess(path, owner, key)`
change grants afterwards. Say what each grant opens: list `Rows` and `Columns`, or say `AllRows = true` and
`AllColumns = true` (new in 1.8.10) when all is meant. A grant that leaves either out still opens all of them, and
warns since 1.8.10.

## What key holders can and can't see

| Hidden from an access key | Visible to every access key |
|---|---|
| Other partitions' rows, statistics and chunk directories | The default group's column names and types |
| Names and types of columns in groups it wasn't granted | File metadata |
| Embedded files of other partitions and file groups | How many partitions there are, and the size of each section |
| Other people's grants and labels | Its own grant: partitions, groups, expiry |

**Don't put secrets in metadata or in the default group's column names.**

## Performance

The owner keeps full speed, and each person's open reads only their own part. On 1.37 million statement lines in
5,000 sections, with one client key per section:

| | JavaScript | .NET |
|---|---:|---:|
| Write the whole file | 2.0 s | 1.2 s |
| Client: open the file and read their section | 1.7 ms | 1.6 ms |
| Owner: open the file and read one section | 2.1 ms | 1.8 ms |
| Owner: each further section, file open | 0.27 ms | 0.21 ms |

- **Opening stays fast however many keys the file has:** 1.4 ms in .NET with 1, 5,000 or 50,000 keys. A key reads a
  short signed list of key-slot pages, the one page with its slot, the header, and its own partitions' directories.
- **Owner lookups by index** read only the partitions holding the matching records (a small chunk map records which
  partition each chunk is in). Finding one record by id among 250,000: 1.7 ms with 100 partitions, 2.0 ms with 1,000.
- **Only the owner uses indexes,** because an index would reveal every partition's values. Access keys don't need
  them: their own rows are found directly, and chunk statistics still skip chunks within them.

## Rows that arrive mixed: `regroup` (new in 1.8.0)

A chunk holds one partition, so rows that come in the order they happened (each city's sales in turn, say) make a
chunk of nearly every row. `write()` with `regroup: true` (.NET `JazminWriteOptions.Regroup`) stores each partition's
rows together, as `compact({ regroup: true })` does for an existing file:

```js
// fragment
write('sales.jzm', rows, { columns, key: owner, access: { partitionBy: 'city', grants }, regroup: true });
```

```csharp
// fragment
var options = new JazminWriteOptions { Key = owner, Access = new() { PartitionBy = "city", Grants = grants }, Regroup = true };
```

50,000 rows, `partitionBy` a city of 8 in random order, three runs each (Windows 11, Node 24, .NET 10):

| 50,000 rows | Rows as given | `regroup` |
|---|---:|---:|
| JavaScript, an array: time | 12.3–20.7 s | 0.34–0.41 s |
| JavaScript, an array: peak memory | 462–467 MB | 136 MB |
| JavaScript, streamed (a generator): time, peak memory | 12.2–12.9 s, 422–452 MB | 0.59–0.71 s, 96 MB |
| JavaScript: file, chunks | 11.90 MB, 43,835 | 0.46 MB, 16 |
| .NET, an array: time, peak memory | 3.2–3.4 s, 157–167 MB | 0.35–0.36 s, 80–81 MB |
| .NET, streamed: time, peak memory | 3.2–3.4 s, 149–152 MB | 0.44–0.50 s, 69–70 MB |

- **The stored order changes.** Rows are stored grouped by partition, each partition's rows in the order given, so
  `rows()`, `get(n)` and row numbers differ from the input. Every key still sees exactly its rows and columns.
- **Memory stays bounded.** The writer holds back at most 65,536 rows, or about 16 MB as `chunkBytes` counts them,
  writing a partition once it fills a chunk and the largest ones at the limit. A row held keeps its own copy of its
  values, so a buffer reused for the next row is fine.
- **`sortedBy`** must start with the partition column (the rows then arrive grouped); any other order is refused, as
  compaction refuses it.
- **Off by default:** files written without it are written as before. `writeAsync` and `JazminWriter` take it too; the
  browser writer doesn't write shared files. In JavaScript, `reader.advise()` names it beside compaction when a file's
  partitions are spread out.
- **No format change:** both libraries read either's regrouped files.

## In Python

The Python package writes and changes shared files too. `access=` holds the partition column, the column groups and the grants.

```python
import jazmin

owner = jazmin.generate_key()                        # "jzk1-...": keep it
thandi, sipho = jazmin.generate_access_key(owner), jazmin.generate_access_key(owner)   # "jza1-...": hand these out

columns = [{"name": "id", "type": "int"}, {"name": "branch", "type": "string"},
           {"name": "salary", "type": "decimal"}]
rows = [(1, "CPT", "52000.00"), (2, "CPT", "48000.00"), (3, "JHB", "61000.00")]
jazmin.write("staff.jzm", columns, rows, key=owner, access={
    "partition_by": "branch",
    "column_groups": {"pay": ["salary"]},
    "grants": [{"key": thandi, "rows": ["CPT"], "label": "Thandi"},
               {"key": sipho, "columns": ["*"], "label": "Sipho"}],
})

for name, key in (("owner", owner), ("Thandi", thandi), ("Sipho", sipho)):
    with jazmin.open("staff.jzm", key=key) as reader:
        print(name, reader.row_count, "rows,", [c["name"] for c in reader.columns])

jazmin.grant_access("staff.jzm", owner, sipho, columns=["*", "pay"])   # more for one key; the rest of its grant stays
jazmin.revoke_access("staff.jzm", owner, thandi)
with jazmin.open("staff.jzm", key=sipho) as reader:
    print("Sipho now:", [c["name"] for c in reader.columns])
```

```text
owner 3 rows, ['id', 'branch', 'salary']
Thandi 2 rows, ['id', 'branch', 'salary']
Sipho 3 rows, ['id', 'branch']
Sipho now: ['id', 'branch', 'salary']
```

- In a grant, `rows` is `"*"` (or left out) or a list of partitions; `columns` is `"*"` (or left out) or a list of column groups, where `"*"` in the list means the columns in no group.
- `grant_access` and `revoke_access` are new in 0.6.0. `jazmin.update(file, key=owner, grants=[...], revoke=[...])` replaces whole grants.
- A new owner key and new access keys for everyone: `jazmin.rotate_owner_key(file, owner)`.
- More: [Quick Start: Python](Quick-Start-Python).

## In Java

The Java library writes and changes shared files too. `CreateOptions` holds the partition column, the column groups and the grants. It takes its rows from `people.jzm`, the test file of [Quick Start: Java](Quick-Start-Java).

```java
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import za.co.smithsoft.jazmin.*;

public class Sharing {
    static void show(Path path, String name, String key) throws Exception {
        try (JazminReader reader = Jazmin.open(path, OpenOptions.key(key))) {
            System.out.println(name + " " + reader.count() + " rows, "
                    + reader.describe().tables().get(0).columns().stream().map(Column::name).toList());
        }
    }

    public static void main(String[] args) throws Exception {
        Path path = Path.of("staff.jzm");
        Files.deleteIfExists(path);
        String owner = Jazmin.newKey();                 // "jzk1-...": keep it
        String thandi = Jazmin.newAccessKey(owner);     // "jza1-...": hand these out
        String sipho = Jazmin.newAccessKey(owner);

        try (JazminReader from = Jazmin.open(Path.of("people.jzm"));
                RowStream rows = from.query(new Query().select("id", "country", "balance").limit(60))) {
            List<ColumnSpec> columns = List.of(ColumnSpec.of("id", "int").nullable(false),
                    ColumnSpec.of("country", "string"), ColumnSpec.of("balance", "decimal"));
            CreateOptions options = new CreateOptions().columns(columns).key(owner)
                    .partitionBy("country").regroup(true)
                    .columnGroup("pay", "balance")
                    .grant(Grant.key(thandi).rows("ZA").allColumns().label("Thandi"))
                    .grant(Grant.key(sipho).allRows().columns("*").label("Sipho"));
            try (JazminWriter writer = Jazmin.create(path, options)) {
                writer.rows(rows).finish();
            }
        }
        show(path, "owner", owner);
        show(path, "Thandi", thandi);
        show(path, "Sipho", sipho);

        // More for one key and none for another: the file is written again.
        UpdateOptions change = new UpdateOptions().key(owner)
                .grant(Grant.key(sipho).allRows().columns("*", "pay").label("Sipho"))
                .revoke(thandi);
        try (JazminWriter writer = Jazmin.update(path, change)) {
            writer.finish();
        }
        show(path, "Sipho now", sipho);

        // Who the file is shared with: by key id, never by key.
        try (JazminReader reader = Jazmin.open(path, OpenOptions.key(owner))) {
            for (AccessGrant grant : reader.access().grants()) {
                System.out.println(grant.label() + ": rows " + (grant.rows() == null ? "all" : grant.rows())
                        + ", columns " + (grant.columns() == null ? "all" : grant.columns()));
            }
        }
    }
}
```

```text
owner 60 rows, [id, country, balance]
Thandi 9 rows, [id, country, balance]
Sipho 60 rows, [id, country]
Sipho now 60 rows, [id, country, balance]
Sipho: rows all, columns [*, pay]
```

- **A grant must say what its key opens:** `rows(...)` or `allRows()`, and `columns(...)` or `allColumns()`. One that does not is refused before anything is written, so no key is given the whole file because a call was left out. In `columns`, `"*"` is the columns of no group.
- `UpdateOptions.grant` replaces a key's whole grant, and `revoke` takes a key away; `AppendOptions.grant` gives a new key access, or an old one more.
- `reader.access()` gives the owner the list of grants, each by its key's id and never by its key, and tells an access key what it opens. It is `null` for a file that is not shared.
- More: [Quick Start: Java](Quick-Start-Java).

## Good to know

- **Keep each partition's rows together,** for example with `sortedBy` on the partition column, or with `regroup`
  (above). A chunk holds exactly one partition, so interleaved rows produce many tiny chunks.
- **The partition column and `sortedBy` columns** must be in the default group `*`, because every key needs them.
- **Partitions added later:** a grant with `rows: '*'` (.NET `AllRows = true`) sees them; a grant listing names doesn't.
- **Key delivery:** fetch the access key text from your secrets endpoint at start-up and pass it to `open` /
  `JazminAccessKey.Parse`. Never log it. The key's `id` (`key.id`, `key.Id`) is safe to log.
- **Browsers** open shared files with access keys; they refuse the owner key, which should never be on a web page.
  For browsing everything, grant a full-read access key.
- **The owner key leaked?** `rotateOwnerKey` gives the file a new owner key and every person a new access key with
  the same rights: see [Encryption and Keys](Encryption-and-Keys) and [Security Model](Security-Model).
- **Several tables** in one file share partitions and grants: see [Several Tables](Several-Tables).
- **Changing a grant in a tool** (1.6.0): the owner's grant list also gives each key's extra file groups
  (`grants[i].files`, .NET `JazminGrantInfo.Files`). A new grant for a key replaces the old one whole, so copy them
  across to keep them.
- **A password or 2FA as well as the key** (1.7.0): a column can be [masked](Masked-Columns), shown as `••••4821`
  until the key holder unlocks it, and a stored file can be
  [locked](Embedded-Files-and-Documents#locked-files-a-password-or-2fa-as-well-as-the-key-170). Both use the same
  locks: a password, an unlock token from your key service, or both. A leaked access key alone then opens neither.
- **Access that ends:** see [Time-Limited Access](Time-Limited-Access). **Records sent back by key holders:** see
  [Sending Records Back](Sending-Records-Back).
