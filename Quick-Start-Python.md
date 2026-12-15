# Quick Start: Python

Read a JAZMIN file from Python in about five minutes. (New in December 2026: package version 0.2.0.)

**The Python package reads files; it does not write them yet.** Write files with the
[JavaScript](Quick-Start-JavaScript) or [.NET](Quick-Start-DotNet) library, or with the
[command-line tool](Command-Line-Tool).

**You need:** Python 3.9 or later.

```bash
pip install jazmin
pip install jazmin[pandas]    # with pandas, for to_pandas()
```

There is a ready-built package for Linux (x86-64 and arm64; glibc 2.28 or later, or Alpine), Windows (x86-64 and
arm64) and macOS (arm64 and x86-64), so nothing is compiled when you install it.

**The examples use the format's own test files**, which anyone may download from the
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

## What it does not do yet

| Not yet in 0.2.0 | What happens |
|---|---|
| Writing files | There are no calls for it |
| Online keys ([Time-Limited Access](Time-Limited-Access)) | Refused with `JazminUnlockRequiredError` |
| [Masked columns](Masked-Columns) | The column is not shown |
| Locked embedded files | Refused with `JazminUnsupportedError` |
| Checking who published a file ([Verified Publishers](Verified-Publishers)) | There are no calls for it |

Nothing is answered wrongly: what the package cannot read, it refuses.

## Errors

| Exception | When |
|---|---|
| `jazmin.JazminFormatError` | The file is not a JAZMIN file, or is damaged |
| `jazmin.JazminKeyError` | No key, the wrong key or password, or a row this access key cannot see |
| `jazmin.JazminAccessExpiredError` | The access key has expired (a `JazminKeyError`) |
| `jazmin.JazminUnlockRequiredError` | The access key is an online key (a `JazminKeyError`) |
| `jazmin.JazminValidationError` | The request is wrong: an unknown column or table, a bad filter |
| `jazmin.JazminUnsupportedError` | A part of a file this version does not read yet |

All are `jazmin.JazminError`.

## How it is built, and how it is proved

- The reading is done by a core written in Rust, in the same
  [repository](https://github.com/SmithSoft-Studios/JAZMIN/tree/main/rust/jazmin). Later languages will be built on
  the same core. The JavaScript and .NET libraries stay as they are.
- The cryptography is not our own: it comes from [aws-lc-rs](https://github.com/aws/aws-lc-rs).
- The format has a [conformance suite](https://github.com/SmithSoft-Studios/JAZMIN/tree/main/spec/conformance):
  cases that every implementation runs against the same files. Version 0.2.0 passes all 322 of its cases, through
  its Python API, on every build.

More: the [package's page on PyPI](https://pypi.org/project/jazmin/) and section 27 of the
[User Guide](https://github.com/SmithSoft-Studios/JAZMIN/blob/main/docs/USER-GUIDE.md#27-python-guide-reading).

The outputs on this page are what version 0.2.0 from PyPI prints for these files.
