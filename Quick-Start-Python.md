# Quick Start: Python

Read and write JAZMIN files from Python in about ten minutes. (Package version 0.6.0, December 2026.)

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

## 11. CSV in and out (new in 0.6.0)

```python
import jazmin

jazmin.from_csv("id,name,score,member\n1,Thandi,71.5,true\n2,,64,FALSE\n", "people.jzm")

with jazmin.open("people.jzm") as reader:
    print([(c["name"], c["type"]) for c in reader.columns])
    print(reader.to_csv(select=["name", "id"]))
    print(reader.to_csv("people.csv"), "rows written to people.csv")
    columns = reader.columns

print(jazmin.import_csv_file("people.csv", "again.jzm", columns=columns), "rows read back")
```

```text
[('id', 'int'), ('name', 'string'), ('score', 'float'), ('member', 'bool')]
name,id
Thandi,1
,2

2 rows written to people.csv
2 rows read back
```

- `to_csv()` gives text, or writes a file when given a path; it takes `filter`, `select`, `offset`, `limit`,
  `delimiter` and `newline`. The text is the same as the JavaScript library's
  ([Converting JSON, CSV, XML](Converting-JSON-CSV-XML)).
- `from_csv` takes text, `import_csv_file` a file, a block at a time. Without `columns` the types are worked out
  from the data.

## 12. Give a key more or less, and new keys (new in 0.6.0)

The owner key does all of these. `grant_access` keeps what the key has and is not given.

```python
import jazmin

owner = jazmin.generate_key()
thandi = jazmin.generate_access_key(owner)
columns = [{"name": "id", "type": "int"}, {"name": "ward", "type": "string"}]
jazmin.write("wards.jzm", columns, [(1, "W1"), (2, "W2"), (3, "W3")], key=owner,
             access={"partition_by": "ward", "grants": [{"key": thandi, "rows": ["W1"], "label": "Thandi"}]})

jazmin.grant_access("wards.jzm", owner, thandi, rows=["W1", "W2"])     # her label and columns stay
with jazmin.open("wards.jzm", key=thandi) as reader:
    print(reader.row_count, "rows after grant_access")

jazmin.revoke_access("wards.jzm", owner, thandi)
try:
    jazmin.open("wards.jzm", key=thandi)
except jazmin.JazminKeyError as refused:
    print("after revoke_access:", refused)

# New keys: for a file with one key, and for a shared file (its owner key and every access key).
key, new_key = jazmin.generate_key(), jazmin.generate_key()
jazmin.write("mine.jzm", columns, [(1, "W1")], key=key)
jazmin.rotate_key("mine.jzm", key=key, new_key=new_key)
print(len(jazmin.open("mine.jzm", key=new_key)), "row under the new key")

lerato = jazmin.generate_access_key(owner)
jazmin.grant_access("wards.jzm", owner, lerato, rows=["W3"], label="Lerato")
rotated = jazmin.rotate_owner_key("wards.jzm", owner)
for entry in rotated["access_keys"]:
    with jazmin.open("wards.jzm", key=entry["key"]) as reader:
        print(entry["label"], "has a new key and reads", reader.row_count, "row")
```

```text
2 rows after grant_access
after revoke_access: This key has not been granted access to this file
1 row under the new key
Lerato has a new key and reads 1 row
```

- `rotate_key` writes a file again under another key or password. Copies made before still open with the old one.
- `rotate_owner_key` gives a shared file a new owner key and a new access key for each old one
  (`rotated["owner_key"]`, and for each key `previous`, `key`, `label`): hand the new keys out again.
  More: [Access Control](Access-Control).

## 13. A key service for online keys (new in 0.6.0)

An online key opens a file only with an unlock token, which the owner's key service gives out
([Time-Limited Access](Time-Limited-Access)). Python now does the service's side too.

```python
import jazmin

owner = jazmin.generate_key()
sipho = jazmin.generate_access_key(owner)
jazmin.write("online.jzm", [{"name": "id", "type": "int"}], [{"id": 1}, {"id": 2}], key=owner,
             access={"grants": [{"key": sipho, "label": "Sipho", "unlock_token": jazmin.generate_unlock_token()}]})

# The reader's side: the key alone is refused, and the error says what to ask for.
try:
    jazmin.open("online.jzm", key=sipho)
except jazmin.JazminUnlockRequiredError as needed:
    file_id, key_id = needed.file_id, needed.key_id
    print(needed)

# The key service's side: it holds the owner key, and looks nothing up without one.
said = jazmin.inspect("online.jzm")
print(said["file_id"] == file_id, said["access_controlled"])
print([entry["label"] for entry in jazmin.list_unlock_tokens("online.jzm", owner)])
token = jazmin.issue_unlock_token("online.jzm", owner, key_id)

with jazmin.open("online.jzm", key=sipho, unlock_token=token) as reader:
    print(reader.row_count, "rows with the token")
```

```text
This key needs an unlock token from the file owner's key service
True True
['Sipho']
2 rows with the token
```

- For locks that need an unlock token: `jazmin.list_file_unlock_tokens` and `jazmin.issue_file_unlock_token`.
- `jazmin.access_key_id(key)` gives a key's id, and `jazmin.access_key_of(file, owner, id)` what the file holds
  for it.
- The owner key stays with the service. Send readers tokens, never that key.

## 14. A masked column as one column (new in 0.6.0)

A masked column ([Masked Columns](Masked-Columns)) is stored as up to three columns. `masked="merge"` gives it as
one, as the viewer shows it.

```python
import jazmin

owner = jazmin.generate_key()
thandi = jazmin.generate_access_key(owner)
columns = [{"name": "id", "type": "int"}, {"name": "name", "type": "string"},
           {"name": "card", "type": "string", "mask": {"lock": "pay", "show": {"last": 4}}}]
rows = [(1, "Thandi", "4111-1111-1111-4821"), (2, "Pieter", "5500-0000-0000-0004")]
jazmin.write("cards.jzm", columns, rows, key=owner,
             access={"grants": [{"key": thandi}]}, locks=[{"id": "pay", "password": "a long passphrase"}])

with jazmin.open("cards.jzm", key=thandi) as reader:
    print(reader.rows().columns)                          # as stored
    print(list(reader.find(masked="merge")))              # one column, as viewers show it
    reader.unlock("pay", password="a long passphrase")
    print(reader.to_csv())                                # merged unless masked="raw"
    print(reader.to_csv(reveal_masked=False))
```

```text
['id', 'name', 'card_shown']
[{'id': 1, 'name': 'Thandi', 'card': '••••4821'}, {'id': 2, 'name': 'Pieter', 'card': '••••0004'}]
id,name,card
1,Thandi,4111-1111-1111-4821
2,Pieter,5500-0000-0000-0004

id,name,card
1,Thandi,••••4821
2,Pieter,••••0004
```

- `to_csv` merges unless you ask for `masked="raw"`. `reveal_masked=False` writes what the values show even when
  the lock is open; a list of names reveals only those columns.
- `to_pandas`, `to_arrow` and `to_columns` give the columns as stored.

## 15. Compact a file, and see progress (new in 0.6.0)

```python
import jazmin

columns = [{"name": "id", "type": "int"}, {"name": "name", "type": "string"}]
said = []
jazmin.write("grown.jzm", columns, ({"id": i, "name": f"person {i}"} for i in range(20_000)),
             chunk_rows=5_000, progress=said.append)
print(", ".join(f"{at['stage']} {at['done']}" for at in said))

for step in range(3):
    jazmin.append("grown.jzm", insert=[{"id": 20_000 + step, "name": "new"}], delete={"id": {"lt": (step + 1) * 1_000}})
done = jazmin.compact("grown.jzm")
print(done["row_count"], "rows;", done["bytes_after"] < done["bytes_before"])
```

```text
write 5000, write 10000, write 15000, write 20000
17003 rows; True
```

Appends add to the end of a file; `compact` writes it again whole, without the rows that were deleted
([Updating, Appending and Compacting](Updating-Appending-and-Compacting)).

## Also in the package

- **Export shapes** ([Export Shapes](Export-Shapes)): `reader.to_json(shape)` and `reader.to_xml(shape)`.
- **Locks:** `reader.unlock(name, password=...)` opens locked files and masked columns.
- **Change files** ([Sending Records Back](Sending-Records-Back)): `jazmin.write_changes` and `jazmin.apply_changes`.
- **Who published a file** ([Verified Publishers](Verified-Publishers)): `jazmin.verify_publisher` checks it.

## What it does not do yet

Not yet in 0.6.0; the JavaScript and .NET libraries do these:

- Transactions, and serving a document's pages.
- A masked column as one column in `to_pandas`, `to_arrow` and `to_columns`.

## Errors

| Exception | When |
|---|---|
| `jazmin.JazminFormatError` | The file is not a JAZMIN file, or is damaged |
| `jazmin.JazminKeyError` | No key, the wrong key or password, or a row this access key cannot see |
| `jazmin.JazminAccessExpiredError` | The access key has expired (a `JazminKeyError`) |
| `jazmin.JazminUnlockRequiredError` | The access key is an online key, and no unlock token was given (a `JazminKeyError`). From `jazmin.open` it has `file_id` and `key_id` |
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
  cases that every implementation runs against the same files. Version 0.6.0 passes all 806 of its cases, through
  its Python API, on every build.

More: the [package's page on PyPI](https://pypi.org/project/jazmin/) and section 27 of the
[User Guide](https://github.com/SmithSoft-Studios/JAZMIN/blob/main/docs/USER-GUIDE.md#27-python-guide).

The outputs on this page are what version 0.6.0 from PyPI prints (sections 1 to 10 were run with the version that added them).
