# Quick Start: Python

Read and write JAZMIN files from Python in about ten minutes. (Package version 0.5.0, December 2026.)

**The package reads, writes and changes files.** Since version 0.4.0 that includes files shared with access keys: `update`
and `append` grant keys access, and `update` revokes it. The
[JavaScript](Quick-Start-JavaScript) and [.NET](Quick-Start-DotNet) libraries read what it writes, and it reads what
they write. To have the latest version: `pip install --upgrade jazmin`.

**You need:** Python 3.9 or later.

```bash
pip install jazmin
pip install jazmin[pandas]    # with pandas, for to_pandas()
pip install jazmin[arrow]     # with pyarrow, for to_arrow() and to write pandas and Arrow tables
```

There is a ready-built package for Linux (x86-64 and arm64; glibc 2.28 or later, or Alpine), Windows (x86-64 and
arm64) and macOS (arm64 and x86-64), so nothing is compiled when you install it.

**The reading examples use the format's own test files**, which anyone may download from the
[repository](https://github.com/SmithSoft-Studios/JAZMIN/tree/main/spec/fixtures). Save `js-plain.jzm` as
`people.jzm`, `js-key.jzm` as `people-key.jzm`, `js-access.jzm` as `people-shared.jzm`, `js-files-key.jzm` as
`people-files.jzm`, and `keys.json` under its own name. The keys in `keys.json` are made up and published on purpose:
never use them for real data.

## 1. Open a file and find rows

```python
import jazmin

with jazmin.open("people.jzm") as reader:
    print(reader.row_count, "rows")
    print([c["name"] for c in reader.columns])
    for row in reader.find({"country": "ZA", "score": {"gte": 80}}, select=["id", "name", "score"]):
        print(row)
```

```text
500 rows
['id', 'name', 'country', 'score', 'balance', 'joined', 'active', 'blob', 'extra']
{'id': 480, 'name': 'Person 480 Johnson', 'score': 80.0}
{'id': 485, 'name': 'Person 485 Smith', 'score': 81.25}
{'id': 490, 'name': 'Person 490 Ndlovu', 'score': 82.5}
```

- A row is a `dict`. `select` chooses the columns.
- The filter is the same [filter language](Filter-Language) as in JavaScript and .NET, written as a `dict`.
- A filter reads only the parts of the file that may hold its rows: the file's statistics and indexes are used, as
  the other libraries use them.
- Use the reader in a `with` block (or call `close()`), so the file is released at once.

## 2. One row, counts, paging

```python
import jazmin

with jazmin.open("people.jzm") as reader:
    print(reader.get(3))
    print(reader.count({"active": True}))
    print(list(reader.rows(select=["id", "country"], offset=10, limit=3)))
    print(list(reader.rows(select=["id"], limit=2, reverse=True)))
    print(reader.verify())
```

```text
{'id': 3, 'name': 'Person 3 Zoë 👋', 'country': 'ZW', 'score': -39.25, 'balance': Decimal('3.03'), 'joined': datetime.datetime(2015, 1, 1, 21, 0, tzinfo=datetime.timezone.utc), 'active': False, 'blob': None, 'extra': {'i': 3, 'tags': ['x', False]}}
200
[{'id': 10, 'country': 'ZA'}, {'id': 11, 'country': 'NA'}, {'id': 12, 'country': 'BW'}]
[{'id': 9007199254740993}, {'id': 498}]
{'checked_by': 'checksum', 'sections': 34, 'bytes': 20792, 'unused_bytes': 0, 'publisher_bytes': 0}
```

Values come as Python's own types:

| In the file | In Python |
|---|---|
| `int` | `int` (any size the file holds: see the last id above) |
| `float` | `float` |
| `decimal` | `decimal.Decimal`, with the digits as written |
| `string` | `str` |
| `bool` | `bool` |
| `datetime` | `datetime.datetime` in UTC |
| `binary` | `bytes` |
| `json` | what `json.loads` gives |
| `list`, `object` ([Nested Columns](Nested-Columns)) | `list`, `dict` |
| null | `None` |

`verify()` checks every part of the file and says how it was checked.

## 3. pandas, or plain columns

```python
import jazmin

with jazmin.open("people.jzm") as reader:
    frame = reader.to_pandas({"country": "ZA"}, select=["id", "score", "joined"])
    print(frame.head(3).to_string(index=False))
    columns = reader.to_columns({"id": {"lt": 3}}, select=["id", "balance"])
    print(columns)
```

```text
 id  score                    joined
  5 -38.75 2015-01-02 11:00:00+00:00
 10 -37.50 2015-01-03 22:00:00+00:00
 15 -36.25 2015-01-05 09:00:00+00:00
{'id': [0, 1, 2], 'balance': [None, Decimal('1.01'), Decimal('2.02')]}
```

`to_pandas` needs pandas (`pip install jazmin[pandas]`); `to_columns` does not. Both hold the whole result in
memory. A loop over `reader`, `rows()` or `find()` reads a part of the table at a time, so it stays small in memory
on a large file.

**Arrow** (since 0.3.0; `pip install jazmin[arrow]`): `to_arrow` gives a pyarrow `Table`, and is the quicker way for a
large table.

```python
import jazmin

with jazmin.open("people.jzm") as reader:
    table = reader.to_arrow({"country": "ZA"}, select=["id", "score"])
    print(table.num_rows, "rows;", table.column_names)
```

```text
80 rows; ['id', 'score']
```

## 4. Keys, shared files and embedded files

```python
import json
import jazmin

keys = json.load(open("keys.json"))          # the test keys: made up, and published on purpose

with jazmin.open("people-key.jzm", key=keys["key"]) as reader:          # "jzk1-..."
    print(reader.row_count, "rows; encrypted:", reader.encrypted)

with jazmin.open("people-shared.jzm", key=keys["bob"]) as reader:       # an access key, "jza1-..."
    print(reader.row_count, "rows;", [c["name"] for c in reader.columns])

with jazmin.open("people-files.jzm", key=keys["key"]) as reader:
    for f in reader.files:
        print(f["path"], f["type"], f["size"])
    print(reader.read_file("index.html").decode("utf-8"))
    print(reader.read_file_range("docs/za.bin", 0, 4).hex())
```

```text
500 rows; encrypted: True
80 rows; ['id', 'name', 'country', 'score', 'joined', 'active', 'extra']
docs/shared.bin application/octet-stream 600000
docs/za.bin application/octet-stream 600000
empty.txt text/plain 0
img/logo.svg image/svg+xml 41
index.html text/html 23
<h1>JAZMIN interop</h1>
07264564
```

- **A key or a password** ([Encryption and Keys](Encryption-and-Keys)): `key="jzk1-..."` or `password="..."`.
  Without it the file is refused with `JazminKeyError`.
- **A shared file** ([Access Control](Access-Control)): an access key reads the rows and columns it was granted and
  nothing else. Bob's key above has 80 of the 500 rows, without the columns `balance` and `blob`. The file's
  signature is checked before anything is read.
- **Embedded files** ([Embedded Files and Documents](Embedded-Files-and-Documents)): `files` lists them,
  `read_file` gives one whole (checked against its SHA-256), `read_file_range` a part, reading only that part.
- **Several tables** ([Several Tables](Several-Tables)): `jazmin.open(path, table="orders")`, and
  `reader.table("customers")` for another table of the same open file.

## 5. Write a file

```python
import jazmin
from datetime import datetime, timezone
from decimal import Decimal

columns = [
    {"name": "id", "type": "int", "nullable": False},
    {"name": "branch", "type": "string"},
    {"name": "name", "type": "string"},
    {"name": "paid", "type": "decimal"},
    {"name": "at", "type": "datetime"},
]
at = datetime(2026, 12, 1, 9, 30, tzinfo=timezone.utc)
rows = [
    {"id": 1, "branch": "George", "name": "Thandi", "paid": Decimal("120.50"), "at": at},
    {"id": 2, "branch": "George", "name": "Pieter", "paid": Decimal("80.00"), "at": at},
    {"id": 3, "branch": "Paarl", "name": "Lerato", "paid": Decimal("99.95"), "at": None},
]
print(jazmin.write("payments.jzm", columns, rows, indexes=[("name", "sorted")]), "rows written")

with jazmin.open("payments.jzm") as reader:
    print(list(reader.find({"name": "Lerato"})))
```

```text
3 rows written
[{'id': 3, 'branch': 'Paarl', 'name': 'Lerato', 'paid': Decimal('99.95'), 'at': None}]
```

- A column is a `dict` with a `name` and a `type` (the types in the table above). A row is a `dict`, or a tuple in the
  order of the columns.
- A value must be of its column's type: one that does not fit is refused with `JazminValidationError`, which names the
  column. A `datetime` needs a time zone.
- `rows` may be any iterable. For rows that arrive over time, use `with jazmin.Writer(path, columns) as writer:` and
  `writer.write_row(row)`. One part of the table is in memory at a time.
- `password="..."` or `key=jazmin.generate_key()` encrypts the whole file.

## 6. Share a file with access keys

```python
import jazmin

with jazmin.open("payments.jzm") as reader:
    columns, rows = reader.columns, list(reader)

owner = jazmin.generate_key()                # "jzk1-...": the owner's key, keep it safe
thandi = jazmin.generate_access_key(owner)   # "jza1-...": give it to Thandi

jazmin.write("payments-shared.jzm", columns, rows, key=owner, access={
    "partition_by": "branch",
    "column_groups": {"money": ["paid"]},
    "grants": [{"key": thandi, "rows": ["George"], "columns": ["*"], "label": "Thandi"}],
})

with jazmin.open("payments-shared.jzm", key=thandi) as reader:
    print([c["name"] for c in reader.columns])
    print(list(reader.rows(select=["id", "name"])))
```

```text
['id', 'branch', 'name', 'at']
[{'id': 1, 'name': 'Thandi'}, {'id': 2, 'name': 'Pieter'}]
```

Thandi's key reads the rows of George, without the column `paid` ([Access Control](Access-Control)). Grants can also
expire or need an unlock token ([Time-Limited Access](Time-Limited-Access)), and a column can be masked
([Masked Columns](Masked-Columns)).

## 7. Change a file

```python
import jazmin

print(jazmin.update("payments.jzm", set={"branch": "Knysna"}, where={"id": 2}))
print(jazmin.append("payments.jzm", insert=[{"id": 4, "branch": "Paarl", "name": "Sipho"}]))

with jazmin.open("payments.jzm") as reader:
    print(list(reader.rows(select=["id", "branch", "name"])))
```

```text
{'row_count': 3, 'inserted': 0, 'updated': 1, 'deleted': 0}
{'row_count': 4, 'inserted': 1, 'updated': 0, 'deleted': 0, 'append_count': 1, 'deleted_row_count': 0, 'expired_grants_removed': 0}
[{'id': 1, 'branch': 'George', 'name': 'Thandi'}, {'id': 2, 'branch': 'Knysna', 'name': 'Pieter'}, {'id': 3, 'branch': 'Paarl', 'name': 'Lerato'}, {'id': 4, 'branch': 'Paarl', 'name': 'Sipho'}]
```

`update` writes the file again in its place; `append` adds to it without writing it again, which is quicker on a large
file. Both also take `upsert` (with `key_columns`) and `delete`
([Updating, Appending and Compacting](Updating-Appending-and-Compacting)).

## 8. Change who opens a shared file (since 0.4.0)

```python
import jazmin

with jazmin.open("payments.jzm") as reader:
    columns, rows = reader.columns, list(reader)
owner = jazmin.generate_key()
thandi, pieter = jazmin.generate_access_key(owner), jazmin.generate_access_key(owner)
jazmin.write("team.jzm", columns, rows, key=owner, access={
    "partition_by": "branch",
    "grants": [{"key": thandi, "rows": ["George"], "label": "Thandi"}],
})

def ids(key):
    with jazmin.open("team.jzm", key=key) as reader:
        return sorted(row["id"] for row in reader)

# An append: a new key, and more for Thandi, without writing the file again
jazmin.append("team.jzm", key=owner, grants=[
    {"key": pieter, "rows": ["Paarl"], "label": "Pieter"},
    {"key": thandi, "rows": ["George", "Knysna"], "label": "Thandi"},
])
print("Thandi", ids(thandi), "Pieter", ids(pieter))

# An update: the file is written again with new secrets, and Pieter's key opens nothing of it
jazmin.update("team.jzm", key=owner, revoke=[pieter])
try:
    ids(pieter)
except jazmin.JazminKeyError as error:
    print(error)
```

```text
Thandi [1, 2] Pieter [3, 4]
This key has not been granted access to this file
```

- A grant **replaces** the key's old one: `rows` or `columns` left out mean all of them.
- **An append only gives more.** It keeps the file's secrets, so a grant that opens less, expires earlier or has another
  unlock token is refused: use `update`. A revoked key still opens copies made before.
- `append` also stores and removes embedded files (`add_files=`, `remove_files=`), and gives lists and objects new fields
  (`columns=`).
- Embedded files, document settings, saved shapes, locks and masked columns stay when a file is updated or appended to.

## 9. Write a pandas or Arrow table (new in 0.5.0)

```python
import jazmin
import pandas as pd

frame = pd.DataFrame({
    "id": [1, 2, 3],
    "name": ["Thandi", "Pieter", "Lerato"],
    "card": ["4111-1111-1111-4821", "5500-0000-0000-0004", None],
})
print(jazmin.write("cards.jzm", rows=frame), "rows written")

with jazmin.open("cards.jzm") as reader:
    print([(c["name"], c["type"]) for c in reader.columns])
```

```text
3 rows written
[('id', 'int'), ('name', 'string'), ('card', 'string')]
```

Without `columns`, they are made from the table's own. `append` and `update` take such a table in place of rows too. It needs
pyarrow (`pip install jazmin[arrow]`).

## 10. Change more of a file (new in 0.5.0)

`update` changes almost everything in a file, in one go:

```python
import jazmin

with jazmin.open("cards.jzm") as reader:
    columns, rows = reader.columns, list(reader)
owner = jazmin.generate_key()
thandi = jazmin.generate_access_key(owner)
jazmin.write("members.jzm", columns, rows, key=owner, access={"grants": [{"key": thandi}]})

jazmin.update("members.jzm", key=owner,
              sorted_by=["name"],
              indexes={"id": ["sorted"]},
              locks=[{"id": "pay", "password": "a long passphrase"}],
              masks={"card": {"lock": "pay", "show": {"last": 4}}},
              add_files=[{"path": "readme.txt", "content": "Members, December"}])

with jazmin.open("members.jzm", key=thandi) as reader:
    for row in reader:
        print(row)
    reader.unlock("pay", password="a long passphrase")
    print(reader.get(1)["card"])                # the second row
```

```text
{'id': 3, 'name': 'Lerato', 'card_shown': None}
{'id': 2, 'name': 'Pieter', 'card_shown': '••••0004'}
{'id': 1, 'name': 'Thandi', 'card_shown': '••••4821'}
5500-0000-0000-0004
```

- **Also:** `add_tables=`, `remove_tables=`, `rename_tables=` and `links=`; new fields in lists and objects (`columns=`);
  document settings (`package=`) and saved shapes. `tables=` gives the changes of the file's other tables.
- **A mask** ([Masked Columns](Masked-Columns)) goes to every key that had the column. `masks={"card": None}` takes it away.
- **On a large file,** `progress=` takes a function that is told how far the update is. Ctrl+C stops it, and the file is
  then as it was.

## Also in the package

- **Export shapes** ([Export Shapes](Export-Shapes)): `reader.to_json(shape)` and `reader.to_xml(shape)`.
- **Locks:** `reader.unlock(name, password=...)` opens locked files and masked columns.
- **Change files** ([Sending Records Back](Sending-Records-Back)): `jazmin.write_changes` and `jazmin.apply_changes`.
- **Who published a file** ([Verified Publishers](Verified-Publishers)): `jazmin.verify_publisher` checks it.

## What it does not do yet

Not yet in 0.5.0; the JavaScript and .NET libraries do these:

- `compact`. An `update` writes the file again whole, which also drops deleted rows.
- Reading and writing CSV, and transactions.

## Errors

| Exception | When |
|---|---|
| `jazmin.JazminFormatError` | The file is not a JAZMIN file, or is damaged |
| `jazmin.JazminKeyError` | No key, the wrong key or password, or a row this access key cannot see |
| `jazmin.JazminAccessExpiredError` | The access key has expired (a `JazminKeyError`) |
| `jazmin.JazminUnlockRequiredError` | The access key is an online key, and no unlock token was given (a `JazminKeyError`) |
| `jazmin.JazminFileLockedError` | The embedded file is behind a lock that has not been opened (a `JazminKeyError`) |
| `jazmin.JazminValidationError` | The request is wrong: an unknown column or table, a bad filter, a value that does not fit its column |
| `jazmin.JazminUnsupportedError` | A part of a file this version does not read yet |

All are `jazmin.JazminError`.

## How it is built, and how it is proved

- The reading and writing are done by a core written in Rust, in the same
  [repository](https://github.com/SmithSoft-Studios/JAZMIN/tree/main/rust/jazmin). Later languages will be built on
  the same core. The JavaScript and .NET libraries stay as they are.
- The cryptography is not our own: it comes from [aws-lc-rs](https://github.com/aws/aws-lc-rs).
- The format has a [conformance suite](https://github.com/SmithSoft-Studios/JAZMIN/tree/main/spec/conformance):
  cases that every implementation runs against the same files. Version 0.5.0 passes all 729 of its cases, through
  its Python API, on every build.

More: the [package's page on PyPI](https://pypi.org/project/jazmin/) and section 27 of the
[User Guide](https://github.com/SmithSoft-Studios/JAZMIN/blob/main/docs/USER-GUIDE.md#27-python-guide).

The outputs on this page are what version 0.5.0 from PyPI prints.
