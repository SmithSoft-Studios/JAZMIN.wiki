# Security Model

What JAZMIN protects, how, and what it deliberately doesn't. For day-to-day key handling see
[Encryption and Keys](Encryption-and-Keys); for per-person access, [Access Control](Access-Control).

## Building blocks

Only standard algorithms, available natively in browsers (WebCrypto), Node.js and .NET. No custom cryptography.

| Purpose | Algorithm |
|---|---|
| Authenticated encryption of every section | AES-256-GCM, 96-bit random nonce, 128-bit tag |
| Keys per section, from a key | HKDF-SHA256 |
| Key from a password | PBKDF2-HMAC-SHA256, 600,000 iterations by default (readers refuse below 1,000 and above 10,000,000) |
| Owner signatures on shared files | ECDSA P-256 with SHA-256 |
| Integrity of plain (unencrypted) files | CRC-32: accidental damage only |

## Keys

```mermaid
flowchart TD
  K["Key (jzk1-...) or password"] -->|HKDF / PBKDF2| M[Master key]
  M -->|HKDF + file salt| HK[Header key]
  HK --> H["Header: tables, columns, metadata,<br/>directories, keyring (3 random secrets)"]
  M -->|"HKDF + keyring secret + section id"| SK["A unique key for every<br/>chunk, index and file section"]
```

- **Every section has its own key,** derived from the master key *and* a random secret stored in the encrypted header.
- **Every ciphertext is bound** to its file id, its codec and length, and its section's identity. Moving, swapping or
  copying sections between files, changing the codec byte, or stripping encryption all fail authentication.
- **A new version of a file** (update, compact, rotation) gets a new file id, salt and secrets.
- **Keys carry a checksum:** a mistyped `jzk1-` or `jza1-` key is reported as a typo, not as wrong data.

## Shared files

An access-controlled file has an **owner key** and **access keys**:

- Each file version has fresh random secrets; every partition and every column group gets a secret derived from them.
  A chunk of partition *p* and column group *g* needs **both** secrets to open.
- Each access key has a **key slot** holding only the secrets it was granted. From those, the owner secret and all other
  secrets can't be computed. Partition ids are keyed by the owner secret, so they reveal nothing about partition names.
- The **owner signs** the key-slot list and header with an ECDSA key derived from the owner key. Each access key
  carries the owner's fingerprint, so a key holder can't produce a file that verifies as the owner's, and readers
  reject changed files.
- **Indexes are owner-only,** because an index would reveal every partition's values.
- **Online grants** seal the key slot with the access key *and* a random share that only the owner's side holds. The
  share is the unlock token (`jzu1-...`), which the key service issues only before the expiry, so the file can't be
  opened without asking it. The key service needs only the shares, not the owner key.

## What is protected

| In an encrypted file | Protected? |
|---|---|
| Row values, column names and types, metadata, indexes, embedded files and their names | ✔ encrypted and authenticated |
| Any change to the bytes | ✔ detected when that part is read; in every part with `verify()` (new in 1.8.0, below) |
| A wrong key | ✔ refused (*Decryption failed*), never misread |
| A plain file passed off as encrypted (downgrade) | ✔ refused when a key is given (*A key was supplied but the file is not encrypted*) |
| The total size, number and sizes of sections | ✘ visible |
| Whether a password was used, and the PBKDF2 iteration count | ✘ visible |
| Rough row counts | ✘ can be inferred from sizes |

**In shared files, every key holder can also see:** the default column group's names and types; the names and column
counts of restricted groups; file metadata; the number of partitions (as opaque ids) and of key slots; the package
settings (entry page and title); the ids of deleted rows. **Don't put secrets in metadata or default-group column
names.**

## Checking a whole file: `verify()` (new in 1.8.0)

A reader checks each part of a file (a chunk, an index page) when it reads it, and refuses a part that changed. It
doesn't check parts it never reads, so a file you received can open and answer queries even though a byte in an index
you don't use was changed. `reader.verify()` (.NET `reader.Verify()`) checks **every section** of the current version,
one at a time, and throws a format error naming the first that changed:

```js
import { JazminKey, open, write } from '@smithsoft-studios/jazmin';

const key = JazminKey.generate();
const rows = Array.from({ length: 20_000 }, (_, i) => ({ id: i, city: ['Durban', 'Cape Town', 'Pretoria'][i % 3], note: `note ${i}` }));
const file = write(null, rows, { key, indexes: { city: 'sorted', note: 'trigram' } });

const reader = open(file, { key: key.export() });
const { checkedBy, sections, unusedBytes, publisherBytes } = reader.verify(); // and bytes: the bytes checked
console.log(checkedBy, sections, 'sections,', unusedBytes, 'unused bytes,', publisherBytes, 'publisher bytes');
reader.close();

// One byte changed in the text index: a query that doesn't search the notes never reads it
const changed = Buffer.from(file);
changed[changed.length - 5000] ^= 1;
const other = open(changed, { key: key.export() });
console.log(other.count({ city: 'Durban' }), 'rows in Durban');
try {
  other.verify();
} catch (e) {
  console.log(`${e.name}: ${e.message}`);
}
other.close();
```

```text
encryption 13 sections, 0 unused bytes, 0 publisher bytes
6667 rows in Durban
JazminFormatError: Section '0/index/note/trigram' failed its CRC-32 check
```

```csharp
// fragment
using var reader = JazminReader.Open("statement.jzm", new JazminReadOptions { Key = key });
var v = reader.Verify();   // JazminVerification: CheckedBy, Sections, Bytes, UnusedBytes, PublisherBytes
```

From the command line: `jazmin check statement.jzm` ([Command-Line Tool](Command-Line-Tool)).

| File | Checked by | What it catches |
|---|---|---|
| Shared (access control) | Each section's SHA-256 against the owner's signature. Needs the owner key | Any change to a section |
| Encrypted with a key or password | Each section's authentication tag | Any change to a section |
| Plain | Each section's CRC-32 | Accidental damage only: anyone can change a plain file and its checksums |

- **Also checked:** the preamble and trailer values no checksum or key covers (reserved bytes; the password flag only
  on a password file, with an iteration count readers accept; the appended flag on an appended file; the trailer's
  key-slot and signature fields only in a shared file), a section reference that points outside the file (refused
  before anything is read for it), and a damaged end of file that makes readers fall back to the version before the
  last append. A section the opening key can't decrypt is reported as changed, not as a key error.
- **Not caught, by design:** a key file given the password flag *and* a valid iteration count (it reads as a password
  file opened with its derived key), and the appended flag set on a file never appended to (an append cut short leaves
  it). Neither changes what the file holds.
- **Unused bytes** that appends left behind are counted in `unusedBytes`, not checked; `compact()` removes them. In a
  file never appended to, any byte outside the sections, the trailer and a publisher signature is a change.
- **A publisher signature** is checked to be whole and counted in `publisherBytes`. Who signed it is
  `verifyPublisher()`'s check ([Verified Publishers](Verified-Publishers)).
- **A quick check of a plain file:** `verify({ quick: true })` (.NET `Verify(quick: true)`, `jazmin check --quick`)
  checks each section's checksum and envelope without decompressing it. It leaves out the decompressed length in a
  compressed section's envelope, which no checksum covers; a query reading that section still finds a change there.
  Encrypted and shared files are checked in full either way.
- **Cost** (five runs each, each in its own process): a 17 MB encrypted file of 200,000 rows with sorted and trigram
  indexes took 66–118 ms in Node 24, against 243–433 ms to read every row, with peak memory about 22 MB above opening
  it; a 2.7 MB encrypted file of 200,000 rows with the same indexes took 16–27 ms in .NET 10 (78–97 ms for a process's
  first call), allocating 262 KB. The quick check of a plain 2.3 MB file of 200,000 rows: 27 → 3.6 ms in Node and
  22 → 4.5 ms in .NET (median of 5 runs).
- **In a browser** (1.8.1): `await reader.verify({ quick })` in the browser reader, with the same result, for
  plain files and files with a key or password (a shared file needs its owner key, which browsers never hold). The
  viewer runs it on every file that isn't signed and shows **Damaged** if a part fails: 28–34 ms for a plain 5.9 MB file
  of 1,000,000 rows, 154–203 ms encrypted (Node 24 through the browser reader, five runs).
- **No format change:** `verify()` only reads the file.

## Limits by design

- **Revocation applies to new versions.** Someone who kept a copy of an old version, and their old key, can still read
  what that key was granted in that copy.
- **Offline expiry relies on the reader.** It catches clocks set back, but someone who deletes their last-seen record
  and winds the clock back, or runs modified software, can still open a copy they hold. Use online keys when it
  matters. See [Time-Limited Access](Time-Limited-Access).
- **The owner key is everything.** It reads all, changes the file, grants and revokes, and can't be revoked itself.
  Keep it on servers you control, in a secret manager. Browsers refuse it. If it leaks, `rotateOwnerKey` issues a new
  owner key and new access keys.
- **A signature proves who produced a file, not who saw it.** Anyone can copy data they're allowed to see into a file of
  their own; it just won't verify as the owner's.
- **Appended files can be rolled back** to an earlier version by cutting them at an earlier trailer: that version was
  signed by the owner too. If you need to know a file is the latest, record its `appendCount` or length elsewhere.
- **Compression can leak** through sizes when attacker-chosen text shares a section with secrets and the attacker sees
  the file size. Use `codec: 'none'` for such data.
- **Plain files** have CRC checks only: they catch accidents, not tampering.

## Hostile files

Readers treat every file as untrusted: declared lengths and counts are never trusted, memory is bounded by each section's
recorded size, PBKDF2 iteration counts outside 1,000–10,000,000 are refused before any work, and unknown flags or
features are refused. Both libraries have fuzz tests that feed the readers damaged and hostile input, and a long fuzz run (hours, on both
libraries) is part of the checks before a release.

**Embedded documents are untrusted content.** The viewer runs a package's pages in a sandbox with no network (beyond the
package's allowed `https://` origins), no storage and no access to the key; servers serve pages and SVG with a strict
content security policy and a sandbox.

### Node.js 26 and CVE-2026-143945

**On Node.js 26, use 26.15.1 or later, whatever your JAZMIN version.** Node.js 26.0.0 to 26.15.0 have a critical flaw
in `JSON.parse` (December 2026): certain malformed, deeply nested JSON corrupts the process's memory. The JavaScript
library reads the JSON text in a file (`json` columns, metadata, settings) with `JSON.parse`, so a file from someone
else could carry such text. The library cannot work round it. Node.js 22 and 24 are not affected, and the .NET library
and the Python package do not use Node.js. Source:
[Node.js](https://nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability).

### Brotli and CVE-2026-111497 (new in 1.8.0)

In October 2026 Node.js fixed an out-of-bounds write in its Brotli decoder (CVE-2026-111497). A JAZMIN file from
someone else can hold Brotli-compressed sections built to reach that flaw: a plain file, a change file, a submission,
or a file encrypted with the sender's own key. (Encryption with a key you hold is checked before anything is
decompressed, so others can't forge those.) Node.js 22.23.4, 24.22.1 and 26.12.1 have the fix; 20.x and older, 23.x
and 25.x never will.

- **The JavaScript library refuses to decompress Brotli on a Node.js release without the fix,** with a validation
  error that says to update. Set `JAZMIN_ALLOW_BROTLI=1` only if your build has the fix backported (some Linux
  distributions keep the version number). Files written with deflate, the default, or no compression are not
  affected. The package names the fixed releases as the Node.js it supports, so npm warns on others.
- **Both libraries refuse change files and submissions that use Brotli** (`applyChanges` / `ApplyChanges`,
  `fileSubmission` / `FileSubmission`), on every Node.js and .NET release, before anything is decompressed. People the
  owner doesn't control write these, and JAZMIN never writes them with Brotli (browsers can't), so nothing legitimate
  changes.
- **.NET:** the runtime bundles the same Brotli decoder. Microsoft fixed it on 25 October 2026 in .NET 10.0.14 (SDK
  10.0.114 or 10.0.403), 9.0.22, 8.0.33 and 11.0.0-rc.3 ([advisory](https://github.com/dotnet/announcements/issues/494)).
  From 1.8.1 (and 1.7.4), the .NET library refuses Brotli-compressed sections on an earlier runtime, .NET 11 previews
  before RC3 included, with a message that names 10.0.14; deflate and uncompressed files are unaffected. Until then,
  update .NET before reading Brotli files from others; self-contained and NativeAOT apps are rebuilt with it.
- **Not affected:** the browser reader and the viewer, which don't decode Brotli.
- The other issues fixed in the same Node.js release don't touch the library, which makes no network connections.
  Applications using it should still update Node.js.

## Package scanners

Scanners such as Socket list what the npm package does. These are expected:

- **Code generation (`new Function`):** the Node reader builds each row with one generated object literal, 2–3× faster
  than without. Only column names (as JSON strings) and integers go into the generated code; with code generation
  disabled, the reader falls back to building rows without it. The browser module generates no code.
- **Environment variables:** only `LOCALAPPDATA` on Windows (where expiring keys keep their last-seen record) and, from
  1.8.0, `JAZMIN_ALLOW_BROTLI` (above); the CLI also reads `JAZMIN_KEY`, `JAZMIN_PASSWORD` and `JAZMIN_UNLOCK_TOKEN`.
- **File system:** `.jzm` files, lock files and last-seen records.
- **No network requests,** except the browser module's `openUrl`, to the address it's given.

## Reporting a vulnerability

Please report security problems **privately**, as described in the repository's
[SECURITY.md](https://github.com/SmithSoft-Studios/JAZMIN/blob/main/SECURITY.md), not in a public issue. Include what is
affected (library and version, viewer, or format), how to reproduce it, and what an attacker could achieve.
