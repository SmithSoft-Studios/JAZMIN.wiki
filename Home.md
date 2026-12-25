# JAZMIN

**JAZMIN** (Javascript Secure Zipped Multi Index Notation) is a file format for lists of records: the data you would
normally keep in a JSON array, a CSV file or a database export. A JAZMIN file (`.jzm`) is:

- **Small:** compressed column by column, with names stored once. About **24× smaller than JSON** and 61% smaller
  than gzipped JSON on the benchmark data.
- **Fast to search:** built-in indexes and per-chunk statistics find matching records without loading the file.
  One record out of 200,000: **1.4 ms** in .NET, against 265 ms with Newtonsoft.Json.
- **Encrypted when you want it:** AES-256 under one key or password, every part authenticated.
- **Shareable in parts:** one file, many keys, each opening only its own rows and columns, with optional expiry.
- **Convertible:** to and from JSON, CSV and XML in one call, including nested JSON and XML shapes.

The same files are read and written by **JavaScript/TypeScript** (Node.js 22 and later, see the packages table
below; and browsers) and **.NET 10**. **Python** reads and writes them too
(since package version 0.4.0, December 2026, it also updates shared files), and so does **Java** 22 and later
(since December 2026).

```js
import { JazminKey, open, write } from '@smithsoft-studios/jazmin';

const customers = [
  { id: 1, name: 'Ann', country: 'ZA', balance: 1520.75 },
  { id: 2, name: 'Bob', country: 'NA', balance: 99.1 },
  { id: 3, name: 'Thabo', country: 'ZA', balance: 310 },
];
const key = JazminKey.generate(); // keep key.export() in a secret manager
write('customers.jzm', customers, { indexes: { country: 'sorted' }, key });

const reader = open('customers.jzm', { key: key.export() });
for (const row of reader.find({ country: 'ZA', balance: { gt: 100 } })) console.log(row.name);
```

```text
Ann
Thabo
```

```csharp
var settings = new JazminSerializerSettings { Key = key };
new JazminSerializer(settings).Serialize("customers.jzm", customers);

using var reader = JazminReader.Open("customers.jzm", new JazminReadOptions { Key = key });
foreach (var c in reader.Query<Customer>(c => c.Country == "ZA" && c.Balance > 100m)) Console.WriteLine(c.Name);
```

## Start here

| I want to... | Read |
|---|---|
| Decide whether JAZMIN fits my data | [Why JAZMIN](Why-JAZMIN) |
| Try it in Node.js or TypeScript (5 minutes) | [Quick Start: JavaScript](Quick-Start-JavaScript) |
| Try it in C# (5 minutes) | [Quick Start: .NET](Quick-Start-DotNet) |
| Read and write files from Python (10 minutes) | [Quick Start: Python](Quick-Start-Python) |
| Read and write files from Java (10 minutes) | [Quick Start: Java](Quick-Start-Java) |
| Understand chunks, statistics and indexes | [Core Concepts](Core-Concepts) |
| Replace JSON files or Newtonsoft.Json | [Migrating from JSON and Newtonsoft](Migrating-from-JSON-and-Newtonsoft) |

## Features

| Feature | What it gives you | Page |
|---|---|---|
| Schemas and types | 8 column types, exact decimals, descriptions and attributes | [Writing Files](Writing-Files) |
| Queries | Filters, paging, projection, counts, `explain` | [Reading and Querying](Reading-and-Querying), [Filter Language](Filter-Language) |
| LINQ and the serializer | `JazminConvert`, attributes, `Query<T>`, `AsQueryable<T>` | [.NET Serializer and LINQ](DotNet-Serializer-and-LINQ) |
| Encryption | Keys, passwords, key rotation | [Encryption and Keys](Encryption-and-Keys) |
| One file, many keys | Rows and columns per key, revocation | [Access Control](Access-Control) |
| Masked columns | Values shown as `••••4821` until a password or 2FA unlocks them | [Masked Columns](Masked-Columns) |
| Verified publishers (new in 1.8.0; certified results once SmithSoft's certification service launches) | Who published a file, that it hasn't changed, and its signed facts, checked offline | [Verified Publishers](Verified-Publishers) |
| Expiring access | Offline and online keys, unlock tokens | [Time-Limited Access](Time-Limited-Access) |
| Records sent back | Submission keys, filing services | [Sending Records Back](Sending-Records-Back) |
| Changing files | Update, upsert, delete, append, compact; transactions and a group writer (new in 1.8.0) | [Updating, Appending and Compacting](Updating-Appending-and-Compacting) |
| Related data | Several tables in one file | [Several Tables](Several-Tables) |
| Documents and attachments | Embedded files, templates, PDFs, locked files | [Embedded Files and Documents](Embedded-Files-and-Documents) |
| Browsers | The viewer, the browser reader and writer | [Viewer and Browser](Viewer-and-Browser) |
| Servers | Serving embedded files, rendering PDFs, async APIs, a reader cache (new in 1.8.0) | [Server Side](Server-Side) |
| JSON, CSV, XML | Import and export, files of any size | [Converting JSON, CSV and XML](Converting-JSON-CSV-XML) |
| Nested output | Export shapes, JSON Schema | [Export Shapes](Export-Shapes) |
| Measured performance | Every benchmark, how to re-run it | [Performance and Benchmarks](Performance-and-Benchmarks) |
| Tuning | Sort order, chunk size, `priority`, memory | [Tuning Speed and Memory](Tuning-Speed-and-Memory) |
| Command line | `jazmin` CLI | [Command-Line Tool](Command-Line-Tool) |

## Reference

[Recipes](Recipes) · [Errors and Troubleshooting](Errors-and-Troubleshooting) · [FAQ](FAQ) ·
[Versions and Compatibility](Versions-and-Compatibility) · [Security Model](Security-Model) ·
[Format Overview](Format-Overview) · [Glossary](Glossary)

## Packages

| Platform | Package | Install |
|---|---|---|
| Node.js 22.23.4, 24.22.1 or 26.15.1 and later, TypeScript, browsers | [`@smithsoft-studios/jazmin`](https://www.npmjs.com/package/@smithsoft-studios/jazmin) | `npm install @smithsoft-studios/jazmin` |
| .NET 10 (10.0.14 or later for Brotli files) | [`Jazmin`](https://www.nuget.org/packages/Jazmin) | `dotnet add package Jazmin` |
| ASP.NET Core 10 | [`Jazmin.AspNetCore`](https://www.nuget.org/packages/Jazmin.AspNetCore) (New in 1.2) | `dotnet add package Jazmin.AspNetCore` |
| Python 3.9+ (its own version numbers, 0.7.0) | [`jazmin`](https://pypi.org/project/jazmin/) | `pip install jazmin` |
| Java 22+ (its own version numbers, 0.1.0) | [`za.co.smithsoft:jazmin`](https://central.sonatype.com/artifact/za.co.smithsoft/jazmin) | Maven or Gradle: `za.co.smithsoft:jazmin:0.1.0` |

Every runnable JavaScript and C# example in this wiki is checked against the libraries with
`tools/check-examples.mjs`: the output shown under an example is what it prints. The Python examples were run
against the package from PyPI, and the Java examples against the jar from Maven Central.
