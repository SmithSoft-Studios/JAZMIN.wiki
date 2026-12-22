# Encryption and Keys

Any JAZMIN file can be encrypted with **AES-256-GCM** under a key or a password. Everything is encrypted and
authenticated: the rows, column names and types, metadata, indexes and embedded files. Reading an encrypted file is
about as fast as reading a plain one.

## Keys or passwords

| | Key | Password |
|---|---|---|
| What it is | 32 random bytes, written as text: `jzk1-` + base64url + checksum | Text a person can remember |
| Made with | `JazminKey.generate()` / `JazminKey.Generate()` | Your user |
| Turned into the file key by | Used directly | PBKDF2-SHA256, 600,000 iterations (deliberately slow) |
| Best for | Services, pipelines, anything automated | People opening files by hand |
| A typo gives | *Key checksum mismatch* (the checksum catches it) | *Decryption failed* |

## The whole life of a key

```js
import { JazminKey, JazminKeyError, inspect, open, rotateKey, write } from '@smithsoft-studios/jazmin';

const rows = [{ id: 1, salary: '52000.00' }, { id: 2, salary: '61000.00' }];
const key = JazminKey.generate();
const keyText = key.export(); // "jzk1-...": store it in a secret manager, never in logs or source control

write('payroll.jzm', rows, { key, metadata: { department: 'finance' } });
const { fileId, ...visible } = inspect('payroll.jzm'); // what anyone can see without a key (fileId is random)
console.log(visible);

const attempt = (label, options) => {
  try {
    const reader = open('payroll.jzm', options);
    console.log(label.padEnd(18), 'opened:', reader.rowCount, 'rows,', JSON.stringify(reader.metadata));
    reader.close();
  } catch (e) {
    console.log(label.padEnd(18), e instanceof JazminKeyError ? 'JazminKeyError:' : e.name, e.message);
  }
};
attempt('no key', {});
attempt('the key text', { key: keyText });
attempt('a typo', { key: keyText.slice(0, 10) + (keyText[10] === 'A' ? 'B' : 'A') + keyText.slice(11) });
attempt('another key', { key: JazminKey.generate() });

// The key leaked? Re-lock the file under a new key, without decoding its rows
const newKey = JazminKey.generate();
rotateKey('payroll.jzm', { key, newKey });
attempt('old key, rotated', { key: keyText });
attempt('new key, rotated', { key: newKey });

// A password instead of a key
write('notes.jzm', [{ note: 'hello' }], { password: 'correct horse battery staple' });
console.log(inspect('notes.jzm').passwordProtected, open('notes.jzm', { password: 'correct horse battery staple' }).get(0));
```

```text
{
  version: '1.0',
  encrypted: true,
  passwordProtected: false,
  accessControlled: false,
  appended: false
}
no key             JazminKeyError: This file is encrypted - supply a key or password
the key text       opened: 2 rows, {"department":"finance"}
a typo             JazminKeyError: Key checksum mismatch - the key text is mistyped or corrupted
another key        JazminKeyError: Decryption failed - wrong key/password or the data was tampered with
old key, rotated   JazminKeyError: Decryption failed - wrong key/password or the data was tampered with
new key, rotated   opened: 2 rows, {"department":"finance"}
true { note: 'hello' }
```

- **What stays visible** without the key: that the file is JAZMIN, its format version, whether it is encrypted or
  password-protected, its total size and the size of each section. Nothing else.
- **A file id** (`inspect().fileId`) is readable without a key, so a key service can tell files apart.
- **Tampering** is detected: changing bytes, swapping chunks, copying sections from another file, or stripping the
  encryption all fail with *Decryption failed* or a signature error.

## In .NET

```csharp
using Jazmin;
using Jazmin.Serialization;

var key = JazminKey.Generate();
string keyText = key.Export(); // store in a secret manager; in production: JazminKey.Parse(secretFromVault)

var settings = new JazminSerializerSettings { Key = JazminKey.Parse(keyText) };
new JazminSerializer(settings).Serialize("payroll.jzm", new[] { new Payslip { Id = 1, Salary = 52000m } });

try { JazminReader.Open("payroll.jzm"); }
catch (JazminKeyException e) { Console.WriteLine(e.Message); }

using (var reader = JazminReader.Open("payroll.jzm", new JazminReadOptions { Key = key }))
    Console.WriteLine($"{reader.RowCount} row, encrypted: {reader.IsEncrypted}");

var newKey = JazminKey.Generate();
JazminFile.RotateKey("payroll.jzm", new JazminKeyRotation { Key = key, NewKey = newKey });
using (var reader = JazminReader.Open("payroll.jzm", new JazminReadOptions { Key = newKey }))
    Console.WriteLine($"rotated: {reader.Query<Payslip>(p => p.Id == 1).Single().Salary}");

public class Payslip
{
    public int Id { get; set; }
    public decimal Salary { get; set; }
}
```

```text
This file is encrypted - supply a key or password
1 row, encrypted: True
rotated: 52000
```

## Handling keys safely

- **Generate keys with the library.** Don't derive them from names, dates or other guessable data.
- **Store `export()` text in a secret manager** (Azure Key Vault, AWS Secrets Manager, HashiCorp Vault). Never next to
  the file, in source control or in logs.
- **Use `export()`, not `toString()`,** wherever you mean to save or send a key. Until 2.0, `toString()` returns the
  same secret text, so a key that ends up in a log line or error message leaks. From 2.0, an access key's
  `toString()` prints only its id.
- **Lost key, lost data.** There is no recovery and no back door.
- **Passwords:** PBKDF2 slows down guessing, but a weak password is still weak. Keep `kdfIterations` at the default
  (600,000) in production; readers refuse files outside 1,000 to 10,000,000.
- **Rotation is fast** because rows aren't decoded: each section is decrypted and encrypted again as stored. On a
  176 MB file it took 0.7 s, against 14–33 s for a full rewrite. Afterwards nothing is shared with the old version:
  new master key, file id, salt and section keys.
- **Rotation can't undo a leak:** anyone who held the old key *and* a copy of the old file can still read that copy.
- **Keys and passwords can change places:** `rotateKey(path, { key, newPassword })` or the reverse.
- **A file with appends is compacted first,** so earlier versions under the old key aren't kept inside it.

## Compression and secrets

Compression can leak information through size: if an attacker can put text of their choosing into a file that also
holds a secret, and can see the file's size, they may learn something about the secret by watching the size change.
If that describes your data, write it with `codec: 'none'`.

## Sharing parts of a file

One key opens everything. To give different people different rows or columns of the same file, use an owner key and
access keys: see [Access Control](Access-Control). To change a shared file's owner key, use `rotateOwnerKey`, which
also issues every person a new access key.

## In Python

The same keys and passwords open a file in every library.

```python
import jazmin

columns = [{"name": "id", "type": "int"}, {"name": "note", "type": "string"}]
rows = [(1, "first"), (2, "second")]

key = jazmin.generate_key()                                   # a random 256-bit key, as "jzk1-..." text
jazmin.write("by-key.jzm", columns, rows, key=key)
jazmin.write("by-password.jzm", columns, rows, password="correct horse battery staple")

print(len(jazmin.open("by-key.jzm", key=key)), len(jazmin.open("by-password.jzm", password="correct horse battery staple")))
try:
    jazmin.open("by-key.jzm", key=jazmin.generate_key())
except jazmin.JazminKeyError as refused:
    print(type(refused).__name__)

print(jazmin.inspect("by-password.jzm")["encrypted"])         # what a file says with no key

new_key = jazmin.generate_key()
jazmin.rotate_key("by-key.jzm", key=key, new_key=new_key)     # or new_password=
print(len(jazmin.open("by-key.jzm", key=new_key)))
```

```text
2 2
JazminKeyError
True
2
```

- `rotate_key` is new in 0.6.0. Copies made before still open with the old key.
- Keep keys out of source code, as on the rest of this page.
- More: [Quick Start: Python](Quick-Start-Python).
## In Java

The same keys and passwords open a file in every library. It takes its rows from `people.jzm`, the test file of [Quick Start: Java](Quick-Start-Java).

```java
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import za.co.smithsoft.jazmin.*;

public class Encrypted {
    public static void main(String[] args) throws Exception {
        Path byKey = Path.of("by-key.jzm");
        Path byPassword = Path.of("by-password.jzm");
        Files.deleteIfExists(byKey);
        Files.deleteIfExists(byPassword);
        String key = Jazmin.newKey();                       // a random 256-bit key, as "jzk1-..." text
        String password = "correct horse battery staple";

        try (JazminReader from = Jazmin.open(Path.of("people.jzm"))) {
            List<ColumnSpec> columns = List.of(ColumnSpec.of("id", "int").nullable(false), ColumnSpec.of("name", "string"));
            byte[] rows;
            try (RowStream stream = from.query(new Query().select("id", "name").limit(2))) {
                rows = stream.readAllBytes();
            }
            try (JazminWriter writer = Jazmin.create(byKey, new CreateOptions().columns(columns).key(key))) {
                writer.rows(rows).finish();
            }
            try (JazminWriter writer = Jazmin.create(byPassword, new CreateOptions().columns(columns).password(password))) {
                writer.rows(rows).finish();
            }
        }

        try (JazminReader one = Jazmin.open(byKey, OpenOptions.key(key));
                JazminReader two = Jazmin.open(byPassword, OpenOptions.password(password))) {
            System.out.println(one.count() + " " + two.count() + " " + two.describe().encrypted());
        }
        try (JazminReader refused = Jazmin.open(byKey, OpenOptions.key(Jazmin.newKey()))) {
            System.out.println("opened");
        } catch (JazminKeyException error) {
            System.out.println(error.getClass().getSimpleName());
        }
    }
}
```

```text
2 2 true
JazminKeyException
```

- A key or a password goes in the options, never in JSON, and no message or `toString()` repeats one.
- The Java library does not give a file a new key yet (`rotateKey` in the other libraries).
- Keep keys out of source code, as on the rest of this page.
- More: [Quick Start: Java](Quick-Start-Java).

