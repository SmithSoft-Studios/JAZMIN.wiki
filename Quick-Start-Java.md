# Quick Start: Java

Read and write JAZMIN files from Java in about ten minutes. (Library version 0.2.0, December 2026.)

**The library reads, writes and changes files**, also files shared with access keys. The
[JavaScript](Quick-Start-JavaScript), [.NET](Quick-Start-DotNet) and [Python](Quick-Start-Python) libraries read
what it writes, and it reads what they write. Until 1.0 a method may still change between versions.

**You need:** Java 22 or later. No other library is needed.

```xml
<dependency>
  <groupId>za.co.smithsoft</groupId>
  <artifactId>jazmin</artifactId>
  <version>0.2.0</version>
</dependency>
```

Gradle: `implementation("za.co.smithsoft:jazmin:0.2.0")`. The library is on
[Maven Central](https://central.sonatype.com/artifact/za.co.smithsoft/jazmin).

- The jar has the format's core inside, ready built for Linux (x86-64 and arm64; glibc 2.28 or later), macOS (arm64
  and x86-64) and Windows (x86-64). Nothing else is installed.
- Start Java with `--enable-native-access=ALL-UNNAMED`. Java prints a warning without it.

Each example below is a whole program. With the jar beside it, run one like this:

```bash
java --enable-native-access=ALL-UNNAMED -cp jazmin-0.2.0.jar Open.java
```

**The reading examples use the format's own test files**, which anyone may download from the
[repository](https://github.com/SmithSoft-Studios/JAZMIN/tree/main/spec/fixtures). Save `js-plain.jzm` as
`people.jzm`, `js-key.jzm` as `people-key.jzm`, `js-access.jzm` as `people-shared.jzm` and `js-files-key.jzm` as
`people-files.jzm`. The keys in `keys.json` are made up and published on purpose: never use them for real data.

## 1. Open a file, count rows, and get rows as JSON

```java
import java.nio.file.Path;
import za.co.smithsoft.jazmin.*;

public class Open {
    public static void main(String[] args) throws Exception {
        try (JazminReader reader = Jazmin.open(Path.of("people.jzm"))) {
            Table table = reader.describe().tables().get(0);
            System.out.println(table.rowCount() + " rows");
            System.out.println(table.columns().stream().map(Column::name).toList());

            Filter filter = Filter.json("""
                    {"country": "ZA", "score": {"gte": 80}}""");
            System.out.println(reader.count(filter) + " rows match");

            String shape = """
                    {"$rows": {"id": "id", "name": "name", "score": "score"}, "$limit": 3}""";
            System.out.println(reader.export(shape, new ExportOptions().filter(filter)));
        }
    }
}
```

```text
500 rows
[id, name, country, score, balance, joined, active, blob, extra]
3 rows match
[{"id":480,"name":"Person 480 Johnson","score":80},{"id":485,"name":"Person 485 Smith","score":81.25},{"id":490,"name":"Person 490 Ndlovu","score":82.5}]
```

- A filter is the same [filter language](Filter-Language) as in the other libraries, as JSON text. Text that is not
  JSON is refused with `JazminValidationException`.
- A filter reads only the parts of the file that may hold its rows: the file's statistics and indexes are used.
- `export` gives rows as JSON (or XML) text in the shape you ask for: an [export shape](Export-Shapes). It needs no
  other library.
- Open a reader in a `try` block as here, so the file is released at once. One reader can be used by several
  threads.

## 2. Rows as an Arrow stream

For many rows, `query` gives them as an [Apache Arrow](https://arrow.apache.org/) stream, a piece at a time, so a
large table does not have to fit in memory.

```java
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import za.co.smithsoft.jazmin.*;

public class Rows {
    public static void main(String[] args) throws Exception {
        try (JazminReader reader = Jazmin.open(Path.of("people.jzm"))) {
            Query query = new Query().filter("""
                    {"active": true}""").select("id", "name", "country").limit(100);
            try (RowStream rows = reader.query(query)) {
                // RowStream is an InputStream: here it is copied to a file, a piece at a time.
                Files.copy(rows, Path.of("active.arrow"), StandardCopyOption.REPLACE_EXISTING);
            }
            System.out.println("active.arrow: " + Files.size(Path.of("active.arrow")) + " bytes");
        }
    }
}
```

```text
active.arrow: 4272 bytes
```

- `RowStream` is an `InputStream`. Give it to Apache Arrow's `ArrowStreamReader` to read the values in Java, or
  to any other program that reads Arrow.
- `select` chooses the columns, and only those are read from the file. `limit` and `offset` page through the rows.
- `getRow(number)` gives one row by its number, as the bytes of a small stream of the same kind.

## 3. Keys, shared files and stored files

The program takes the keys as arguments (`java ... Keys.java <the key> <Bob's key>`): `key` and `bob` in
`keys.json`.

```java
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import za.co.smithsoft.jazmin.*;

public class Keys {
    public static void main(String[] args) throws Exception {
        String key = args[0];        // the file's key: from where you keep secrets, never in the code
        String bobsKey = args[1];    // an access key the owner gave to Bob

        try (JazminReader refused = Jazmin.open(Path.of("people-key.jzm"))) {
            System.out.println("opened without a key?");
        } catch (JazminKeyException error) {
            System.out.println("No key: " + error.getMessage());
        }
        try (JazminReader reader = Jazmin.open(Path.of("people-key.jzm"), OpenOptions.key(key))) {
            System.out.println("With the key: " + reader.count() + " rows");
        }

        // A shared file: an access key opens only what its owner granted it.
        try (JazminReader bob = Jazmin.open(Path.of("people-shared.jzm"), OpenOptions.key(bobsKey))) {
            FileAccess access = bob.access();
            System.out.println("Bob reads " + bob.count() + " rows, of " + access.visiblePartitions());
            System.out.println("Column groups: " + access.table("").visibleColumnGroups() + " of " + access.table("").columnGroups());
            System.out.println(bob.describe().tables().get(0).columns().stream().map(Column::name).toList());
        }

        // Files stored inside a file.
        try (JazminReader reader = Jazmin.open(Path.of("people-files.jzm"), OpenOptions.key(key))) {
            for (StoredFile file : reader.files()) {
                System.out.println(file.path() + " (" + file.type() + ", " + file.size() + " bytes)");
            }
            System.out.println(new String(reader.readFile("index.html"), StandardCharsets.UTF_8));
        }
    }
}
```

```text
No key: This file is encrypted - supply a key or password
With the key: 500 rows
Bob reads 80 rows, of [ZA]
Column groups: [*] of [*, pii]
[id, name, country, score, joined, active, extra]
docs/shared.bin (application/octet-stream, 600000 bytes)
docs/za.bin (application/octet-stream, 600000 bytes)
empty.txt (text/plain, 0 bytes)
img/logo.svg (image/svg+xml, 41 bytes)
index.html (text/html, 23 bytes)
<h1>JAZMIN interop</h1>
```

- A key, a password or an unlock token goes in `OpenOptions`, never in JSON. No message and no `toString()` repeats
  one. `OpenOptions.password("...")` opens a file written with a password.
- With an access key the rows and columns it was not granted are simply not there: Bob's file has 80 rows and no
  `balance` or `blob` column. See [Access Control](Access-Control).
- `access()` says how a shared file is shared, as the key that opened it is told. It is `null` for a file that is
  not shared.
- `readFile(path, start, end)` reads a part of a stored file. See
  [Embedded Files and Documents](Embedded-Files-and-Documents).

## 4. Write, share, append and update

Rows are given to a writer as Arrow data: what an Arrow library makes, or, as here, what a reader's `query` gives.

```java
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import za.co.smithsoft.jazmin.*;

public class Write {
    public static void main(String[] args) throws Exception {
        Path path = Path.of("southern.jzm");
        Files.deleteIfExists(path);
        String ownerKey = Jazmin.newKey();                  // keep it: the file cannot be read without it
        String thandisKey = Jazmin.newAccessKey(ownerKey);  // give it to Thandi

        try (JazminReader from = Jazmin.open(Path.of("people.jzm"))) {
            // The columns of the file that is read; rows come as the Arrow stream a query gives.
            List<ColumnSpec> columns = from.describe().tables().get(0).columns().stream().map(ColumnSpec::from).toList();
            CreateOptions options = new CreateOptions().columns(columns).key(ownerKey)
                    .partitionBy("country").regroup(true)
                    .grant(Grant.key(thandisKey).rows("ZA").allColumns().label("Thandi"));
            try (JazminWriter writer = Jazmin.create(path, options);
                    RowStream rows = from.query(new Query().filter("""
                            {"country": {"in": ["ZA", "NA"]}}"""))) {
                Written done = writer.rows(rows).finish();
                System.out.println("Written: " + done.tables().get(0).rowCount() + " rows");
            }

            // More rows, added after the file's last version without writing it again.
            try (JazminWriter writer = Jazmin.append(path, new AppendOptions().key(ownerKey));
                    RowStream rows = from.query(new Query().filter("""
                            {"country": "BW"}"""))) {
                System.out.println("Appended: " + writer.rows(rows).finish().tables().get(0).inserted() + " rows");
            }
        }

        // The file written again with a change: some rows deleted.
        TableChange change = new TableChange().delete(Filter.json("""
                {"score": {"lt": 20}}"""));
        try (JazminWriter writer = Jazmin.update(path, new UpdateOptions().key(ownerKey).table("", change))) {
            Written.TableWritten done = writer.finish().table("");
            System.out.println("Updated: " + done.deleted() + " rows deleted, " + done.rowCount() + " left");
        }

        try (JazminReader thandi = Jazmin.open(path, OpenOptions.key(thandisKey))) {
            System.out.println("Thandi reads " + thandi.count() + " rows");
        }
        try (JazminReader owner = Jazmin.open(path, OpenOptions.key(ownerKey))) {
            System.out.println("The owner reads " + owner.count() + " rows");
            for (AccessGrant grant : owner.access().grants()) {
                System.out.println("Shared with " + grant.label() + ": rows " + grant.rows());
            }
        }
    }
}
```

```text
Written: 180 rows
Appended: 100 rows
Updated: 121 rows deleted, 159 left
Thandi reads 46 rows
The owner reads 159 rows
Shared with Thandi: rows [ZA]
```

- Nothing is done to a file until `finish()`. A writer that is closed without it is given up, and a file that was
  there is as it was.
- **A grant must say what its key opens:** `rows(...)` or `allRows()`, and `columns(...)` or `allColumns()`. One
  that does not is refused with `JazminValidationException` before anything is written, so no key is given the
  whole file because a call was left out.
- With the owner key, `access().grants()` lists who the file is shared with: each grant by its key's id, never by
  its key, so the list can be shown and logged.
- `UpdateOptions` also grants and revokes keys (`grant`, `revoke`), and changes tables, indexes, stored files and
  masks. See [Updating and Appending](Updating-Appending-and-Compacting).
- To make Arrow data from values of your own, use Apache Arrow's `ArrowStreamWriter`.

## 5. CSV in and out, and new keys for a file

Since 0.2.0. CSV text is read and written a piece at a time, as every JAZMIN library reads and writes it
([Converting JSON, CSV and XML](Converting-JSON-CSV-XML)), with no Arrow library.

```java
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import za.co.smithsoft.jazmin.*;

public class CsvAndKeys {
    public static void main(String[] args) throws Exception {
        Path csv = Path.of("za.csv");
        Path path = Path.of("za.jzm");
        Files.deleteIfExists(path);

        // Rows out as CSV text, a piece at a time. No Arrow library is needed.
        try (JazminReader reader = Jazmin.open(Path.of("people.jzm"));
                RowStream text = reader.exportCsv(new Query().filter("""
                        {"country": "ZA"}""").select("id", "name", "score"));
                OutputStream out = Files.newOutputStream(csv)) {
            text.transferTo(out);
        }
        Files.readAllLines(csv).stream().limit(3).forEach(System.out::println);

        // CSV in: the columns are worked out from the text, then written to a file under a key.
        String key = Jazmin.newKey();
        List<ColumnSpec> columns = Jazmin.csvColumns(csv);
        System.out.println(columns.stream().map(c -> c.name() + " " + c.type()).toList());
        try (JazminWriter writer = Jazmin.create(path, new CreateOptions().columns(columns).key(key));
                InputStream in = Files.newInputStream(csv)) {
            System.out.println("Written: " + writer.csv(in).finish().tables().get(0).rowCount() + " rows");
        }

        // New keys for the file, for when the old one may be known to someone who should not have it.
        String newKey = Jazmin.newKey();
        Jazmin.rotateKey(path, new RotateOptions().key(key).newKey(newKey));
        try (JazminReader reader = Jazmin.open(path, OpenOptions.key(newKey))) {
            System.out.println("The new key reads " + reader.count() + " rows");
        }
        try (JazminReader reader = Jazmin.open(path, OpenOptions.key(key))) {
            System.out.println("The old key reads " + reader.count() + " rows");
        } catch (JazminException e) {
            System.out.println("The old key is refused: " + e.getClass().getSimpleName());
        }
    }
}
```

```text
id,name,score
5,Person 5 Smith,-38.75
10,Person 10 Ndlovu,-37.5
[id int, name string, score float]
Written: 80 rows
The new key reads 80 rows
The old key is refused: JazminKeyException
```

- `Jazmin.csvColumns` makes an int, a float or a bool column when every value is one, else a string.
  `new CsvOptions().inferTypes(false)` keeps every column a string, which keeps a value such as `0042`.
  `CsvOptions.delimiter` and `newline` give another delimiter and line end.
- `writer.upsertCsv(table, text, options)` upserts rows by the key columns, in an append or an update.
- CSV text that is refused (no header, a record with more fields than the header, a name the table does not have or
  one named twice, a value that is not of its column's type) is a `JazminValidationException`, and no new file is
  left behind.
- `Jazmin.rotateKey` also takes `password` and `newPassword`. `Jazmin.rotateOwnerKey(path, ownerKey)` gives a
  shared file a new owner key, every grant a new access key and every online grant a new unlock token. Its answer
  is the only record of the new keys: keep the owner key and hand each person theirs. Printed, it shows key ids and
  labels and no key or token.

## Also in the library

| Call | What it gives |
|---|---|
| `reader.verify()`, `reader.checkLinks(limit)` | A check of the whole file, and of the links between tables |
| `Jazmin.verifyPublisher(path)` | Who published a file, and that it has not changed ([Verified Publishers](Verified-Publishers)) |
| `reader.locks()`, `reader.unlock(...)`, `reader.maskedColumns()` | Locks and [masked columns](Masked-Columns) |
| `new Query().maskedAsOne()` | Each masked column as one column, as viewers show it (since 0.2.0) |
| `reader.shapes()`, `reader.exportSaved(name)` | Export shapes saved in the file |
| `reader.writeChanges(Changes)`, `Jazmin.applyChanges(...)` | A change file that the holder of a key sends back, and the owner applies ([Sending Records Back](Sending-Records-Back)) |

The repository has two longer tours,
[Quickstart.java](https://github.com/SmithSoft-Studios/JAZMIN/blob/main/java/examples/Quickstart.java) and
[Write.java](https://github.com/SmithSoft-Studios/JAZMIN/blob/main/java/examples/Write.java), and the library's
[README](https://github.com/SmithSoft-Studios/JAZMIN/blob/main/java/README.md) lists every call.

## What it does not do yet

- Alpine Linux and Windows on arm64 have no ready-built core in the jar: build it from the repository and name it
  with `-Djazmin.library=...`, as the README says.

## Errors

Errors are `JazminException` (unchecked) and its kinds, named as in .NET:

| Exception | When |
|---|---|
| `JazminFormatException` | The file is not a JAZMIN file, or it was changed or damaged |
| `JazminKeyException` | No key, the wrong key or password, or something the key was not granted; with `JazminUnlockRequiredException`, `JazminAccessExpiredException` and `JazminFileLockedException` |
| `JazminValidationException` | The request is wrong: an unknown table or column, a filter that is not one, a row number past the end, a grant that does not say what it opens |
| `JazminUnsupportedException` | The file uses something this version does not read |

A file that cannot be read from disk is an `IOException`.

## How it is built, and how it is proved

The Java library calls the same core, written in Rust, that the Python package is built on: no Java code knows the
file format, so Java reads and writes exactly what Python does. It passes the format's
[conformance suite](https://github.com/SmithSoft-Studios/JAZMIN/tree/main/spec/conformance): 733 reading cases, and
the writing and change-sequence levels, on Linux, Windows and macOS with Java 22 and Java 25. The examples on this
page were run with the jar from Maven Central; the output shown is what they printed.
