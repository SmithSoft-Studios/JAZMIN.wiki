# Export Shapes: Nested JSON and XML

A JAZMIN file holds flat rows. Consumers often want something else: one entry per client, with that client's
transactions and totals. An **export shape** is a small JSON template describing the output you want. The same shape
works in JavaScript and .NET and gives the same result.

- **Checked up front.** A shape that names a column the file doesn't have, or that your key can't see, is rejected
  before any data is read, with the place of the mistake: `Shape at clients[].name: unknown or hidden column 'clientNme'`.
- **Repeated details are written once.** In a group of rows, a column gives the first row's value.
- **Memory stays low.** Each list is a query on the file: only the columns the shape uses are decoded, and filters use
  indexes and statistics.

## From flat rows to clients with their transactions

```js
import { open, shapeSchema, toJSON, toXML, write } from '@smithsoft-studios/jazmin';

write('statements.jzm', [
  { client: 'C1', clientName: 'ABC Corp', address: '10 Test Street', date: new Date('2025-03-01'), amount: 1000 },
  { client: 'C1', clientName: 'ABC Corp', address: '10 Test Street', date: new Date('2025-03-04'), amount: 250.5 },
  { client: 'C2', clientName: 'Test Ltd', address: '2 Test Place', date: new Date('2025-03-02'), amount: 20000 },
], { sortedBy: ['client'], metadata: { title: 'March statements' } });

const shape = {
  title: { $meta: 'title' },              // a metadata member of the file
  clients: {
    $rows: {
      id: 'client',                       // a column: in a group, the first row's value
      name: 'clientName',
      address: 'address',
      balance: { $sum: 'amount' },        // totals over the group's rows
      lines: { $count: true },
      transactions: { $rows: { date: 'date', amount: 'amount' }, $sort: ['date'], $xmlItem: 'transaction' },
    },
    $groupBy: 'client',                   // one entry per client
    $xmlItem: 'client',
  },
  total: { $sum: 'amount' },
};

const reader = open('statements.jzm');
console.log(toJSON(reader, { shape, pretty: true }));
console.log(toXML(reader, { shape, filter: { client: 'C2' } })); // one client only
console.log(Object.keys(shapeSchema(reader, shape).properties)); // a JSON Schema of the output
```

```text
{
  "title": "March statements",
  "clients": [
    {
      "id": "C1",
      "name": "ABC Corp",
      "address": "10 Test Street",
      "balance": 1250.5,
      "lines": 2,
      "transactions": [
        {
          "date": "2025-03-01T00:00:00.000Z",
          "amount": 1000
        },
        {
          "date": "2025-03-04T00:00:00.000Z",
          "amount": 250.5
        }
      ]
    },
    {
      "id": "C2",
      "name": "Test Ltd",
      "address": "2 Test Place",
      "balance": 20000,
      "lines": 1,
      "transactions": [
        {
          "date": "2025-03-02T00:00:00.000Z",
          "amount": 20000
        }
      ]
    }
  ],
  "total": 21250.5
}

<?xml version="1.0" encoding="UTF-8"?>
<export>
  <title>March statements</title>
  <clients>
    <client>
      <id>C2</id>
      <name>Test Ltd</name>
      <address>2 Test Place</address>
      <balance>20000</balance>
      <lines>1</lines>
      <transactions>
        <transaction>
          <date>2025-03-02T00:00:00.000Z</date>
          <amount>20000</amount>
        </transaction>
      </transactions>
    </client>
  </clients>
  <total>20000</total>
</export>

[ 'title', 'clients', 'total' ]
```

The same in .NET, with the same shape text:

```csharp
using Jazmin;
using Jazmin.Formats;
using Jazmin.Query;
using System.Text.Json.Nodes;

using (var writer = JazminWriter.Create("statements.jzm",
    [new("client", JazminType.String), new("clientName", JazminType.String), new("amount", JazminType.Float)],
    new JazminWriteOptions { SortedBy = ["client"] }))
{
    writer.WriteValues("C1", "ABC Corp", 1000.0);
    writer.WriteValues("C1", "ABC Corp", 250.5);
    writer.WriteValues("C2", "Test Ltd", 20000.0);
}

var shape = JazminShape.Parse("""
{ "clients": { "$rows": { "id": "client", "name": "clientName", "balance": { "$sum": "amount" }, "lines": { "$count": true } },
               "$groupBy": "client" },
  "total": { "$sum": "amount" } }
""");
using var reader = JazminReader.Open("statements.jzm");
shape.Validate(reader); // optional: fail early with the place of any mistake
Console.WriteLine(shape.ToJson(reader));
Console.WriteLine(shape.ToJson(reader, JazminFilter.Eq("client", "C1")));

try { JazminShape.Parse("""{ "name": "clientNme" }""").Validate(reader); }
catch (JazminValidationException e) { Console.WriteLine(e.Message); }
```

```text
{"clients":[{"id":"C1","name":"ABC Corp","balance":1250.5,"lines":2},{"id":"C2","name":"Test Ltd","balance":20000,"lines":1}],"total":21250.5}
{"clients":[{"id":"C1","name":"ABC Corp","balance":1250.5,"lines":2}],"total":1250.5}
Shape at name: unknown or hidden column 'clientNme'
```

## What a shape can contain

| In the shape | Gives | Where |
|---|---|---|
| `"column"` | The column's value; in a set of rows, the first row's | Anywhere |
| `12`, `true`, `null` | That literal | Anywhere |
| `{ "$value": "text" }` | A constant, any JSON (use it for literal text) | Anywhere |
| `{ "$meta": "title" }` | A metadata member of the file | Anywhere |
| `{ ... }` | A nested object | Anywhere |
| `{ "$count": true }` | The number of rows | In a set |
| `{ "$sum": "c" }`, `{ "$min": "c" }`, `{ "$max": "c" }` | Total, smallest, largest (null if no values) | In a set |
| `{ "$rows": ... }` | A list | In a set |

A **set** is the whole file (or the export's `filter`), or one group of a `$groupBy` list. Inside a list without
`$groupBy`, each item is **one row**, so aggregates and nested lists aren't allowed there.

| List option | Meaning |
|---|---|
| `$filter` | Only rows matching this [filter](Filter-Language); enclosing lists' and groups' filters apply too |
| `$groupBy` | One item per distinct value (or combination, given an array), in order of first appearance |
| `$sort` | For example `["-amount", "date"]`: `-` means descending; nulls first |
| `$limit` | At most this many items |
| `$xmlItem` | XML element name of each item (default `item`) |

Sums of `int` and `decimal` columns are exact, even beyond 2^53. A decimal sum keeps the largest number of decimals
among its inputs.

## Typical shapes

```js
import { open, toJSON, write } from '@smithsoft-studios/jazmin';

write('sales.jzm', [
  { client: 'C1', country: 'ZA', month: '2026-01', amount: 100 },
  { client: 'C1', country: 'ZA', month: '2026-01', amount: 300 },
  { client: 'C1', country: 'ZA', month: '2026-02', amount: 50 },
  { client: 'C2', country: 'NA', month: '2026-01', amount: 700 },
  { client: 'C2', country: 'NA', month: '2026-02', amount: 20 },
  { client: 'C3', country: 'ZA', month: '2026-02', amount: 90 },
]);
const reader = open('sales.jzm');
const shapes = {
  'distinct values': { countries: { $rows: 'country', $groupBy: 'country', $sort: ['country'] } },
  'top 2 per client': { $rows: { client: 'client', largest: { $rows: 'amount', $sort: ['-amount'], $limit: 2 } }, $groupBy: 'client' },
  'totals per client and month': {
    $rows: { client: 'client', months: { $rows: { month: 'month', total: { $sum: 'amount' } }, $groupBy: 'month' } },
    $groupBy: 'client', $filter: { country: 'ZA' },
  },
  'a constant and a count': { report: { $value: 'Sales' }, rows: { $count: true }, biggest: { $max: 'amount' } },
};
for (const [name, shape] of Object.entries(shapes)) console.log(`${name}:`, toJSON(reader, { shape }));
```

```text
distinct values: {"countries":["NA","ZA"]}
top 2 per client: [{"client":"C1","largest":[300,100]},{"client":"C2","largest":[700,20]},{"client":"C3","largest":[90]}]
totals per client and month: [{"client":"C1","months":[{"month":"2026-01","total":400},{"month":"2026-02","total":50}]},{"client":"C3","months":[{"month":"2026-02","total":90}]}]
a constant and a count: {"report":"Sales","rows":6,"biggest":700}
```

**A statement: header plus lines.** Export one client with a filter; the header values come from the first line:

```json
{ "client": "client", "name": "clientName", "address": "address",
  "lines": { "$rows": { "date": "date", "description": "description", "amount": "amount" } },
  "balance": { "$sum": "amount" } }
```

## Describe the output with JSON Schema

`shapeSchema(reader, shape)` (.NET `shape.ToJsonSchema(reader)`) gives a JSON Schema (draft 2020-12) of the export,
with each member's type and whether it can be null, from the column definitions. Publish it for the consumers of
your export.

## Keep large exports fast and small

- **Sort the file by the column you group by** (`sortedBy: ['client']`). Groups then arrive one after another, and one
  pass writes each group as soon as it is complete, holding only that group's rows. On 1M transactions for 10,000
  clients, with nested lines: **2.3 s in Node, 1.8 s with a 66 MB peak in .NET**.
- **Without that sort,** groups whose items use only first values and totals still take one pass, and memory grows with
  the number of groups. Groups with nested lists are collected in batches of about 100,000 rows. The same export took
  8.7 s in Node, and 5.6 s with a 153 MB peak in .NET.
- **`$sort` holds its list in memory** before writing. For very large lists, rely on the file's own order.
- **Stream to disk** with `exportFile(reader, 'json' | 'xml', path, { shape })` (.NET `WriteJson` / `WriteXml`) instead
  of building a string.
