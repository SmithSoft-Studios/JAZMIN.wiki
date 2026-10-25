# Verified Publishers

> **SmithSoft's certification comes later.** Signature checking is in the libraries and the viewer since 1.8.0, so
> JAZMIN documents can be checked, and the viewer shows whether each file is signed. Verified publishers need
> SmithSoft's certification service, which will launch later (no date yet); its roots are then built into a release.
> Until then every signed file shows as **signed by an unknown key** (with no name), never certified. Nothing can be
> made to look certified in the meantime, and that a file hasn't changed since it was signed is checked already.

To give every document a further layer of trust and security, a file can carry a **publisher signature**: proof of
which company or sole trader published it, checked against certificates SmithSoft issues after verifying who the
publisher is. A certified result can't be forged, and anyone can check it, offline and free:

- **who** published it: the verified name, registration number, country and domain, and any co-signers;
- that **not one byte changed** since it was signed;
- the **facts** signed with it (for a payslip: the period, gross and net pay), shown by your own interface, not by the
  document's pages, which could draw anything;
- the **document code** (`JZ-XXXXX-XXXXX`), short enough to type in;
- whether the publisher has since **withdrawn** or **replaced** it.

## Verifying

```js
import { verifyPublisher, write } from '@smithsoft-studios/jazmin';

write('notes.jzm', [{ id: 1, note: 'Not signed' }]);
const result = verifyPublisher('notes.jzm'); // a path or a Buffer; { password } or { key } adds an encrypted file's facts
console.log(result.status, result.name, result.facts);
```

```text
none null null
```

```csharp
// fragment
var result = JazminFile.VerifyPublisher("payslip.jzm", new JazminPublisherOptions { Password = password });
if (result.Status == JazminPublisherStatus.Certified)
    Console.WriteLine($"{result.Name} ({result.Registration}), {result.DocumentKind} {result.Code}");
```

In a browser: `await JazminBrowser.verifyPublisher(file, { password })` (`jazmin-browser-publisher.js`, or the full
`jazmin-browser.js`). A file is never loaded whole: its end is read and the rest is hashed in slices.

## Results

| `status` | Meaning | Show |
|---|---|---|
| `certified` | Signed by a publisher SmithSoft certified; nothing changed (once SmithSoft's roots are built in) | The name, kind, code and facts |
| `signed` | Signed with a key no trusted root certifies | Only "signed by an unknown key". **Never a name**: anyone can write any name in their own certificate |
| `withdrawn`, `superseded` | Validly signed, but taken back or replaced | That it was withdrawn or replaced |
| `changed` | Changed after signing (`reason`: `digest` or `coverage`) | Not valid |
| `invalid` | The signature doesn't hold (`reason` says why) | Not valid |
| `none` | No publisher signature | "Not signed": who created it, and whether it changed, can't be confirmed; a failure if you expected a signature |
| `not-verified` | Not a valid JAZMIN file | Not valid |

`timestamp` is when the signature was made, as an independent time-stamp proves; a certificate that has expired since
still verifies documents signed while it was valid. `checkedAt` says how fresh the revocation check is; pass
`revocationList` or an online `statusAnswer` for a fresher one.

## What the viewer shows

The viewer checks every file and shows the result in **a bar of its own**, above the document's tabs, as an icon
whose name shows on hover: an **i** for not signed, a **pen** for signed, a **seal with a tick** for a verified
publisher, and a **warning sign** for not valid or damaged (from the next release; 1.8.0 shows words, and no bar for a file
that isn't signed). The verified pictures are from a test build, so they say TEST; once SmithSoft's certification
service launches, a certified file shows the same bar in green without it.

![Verified publisher](https://raw.githubusercontent.com/SmithSoft-Studios/JAZMIN/main/docs/images/publisher/verified-publisher.png)

![Details](https://raw.githubusercontent.com/SmithSoft-Studios/JAZMIN/main/docs/images/publisher/verified-publisher-details.png)

![Not signed: who created it, and whether it changed, can't be confirmed](https://raw.githubusercontent.com/SmithSoft-Studios/JAZMIN/main/docs/images/publisher/not-signed.png)

![Signed, but who signed it isn't verified: no name](https://raw.githubusercontent.com/SmithSoft-Studios/JAZMIN/main/docs/images/publisher/signed-unknown-key.png)

![Not valid: changed after signing](https://raw.githubusercontent.com/SmithSoft-Studios/JAZMIN/main/docs/images/publisher/not-valid-changed.png)

**Damaged** (next release): a file that isn't signed, in which a part failed its check. The viewer checks the whole
file once it has opened, so this can appear a moment after the data, also for a part no page has read yet.

![Damaged: part of the file was changed or corrupted after it was written](https://raw.githubusercontent.com/SmithSoft-Studios/JAZMIN/main/docs/images/publisher/damaged.png)

- A **certified document is sealed**: shown without the internet, so what it shows can't change.
- **Embedded in another site's page**, the viewer shows no name, only that the file is signed.
- The demo gallery's `signatures.html` shows every result in the test build.

## If you show results in your own app

- Show them in your app's own interface, never inside the document.
- Never show a name for `signed`.
- For a decision that matters (a loan, a lease), confirm the document with SmithSoft rather than relying only on a
  check made on the applicant's device.

## Good to know

- **A signature confirms one exact version.** Appending, updating, re-granting access or compacting writes a new
  version, which shows as `none`: it never borrows the old signature. The publisher signs the new version and marks the
  old one replaced.
- **Readers of 1.0 to 1.7** read signed files as before: the signature block sits before the header, where they see
  unused bytes.
- A signature adds about **5 KB** to a file.
- **`reader.verify()`** (new in 1.8.0) checks that a signed file is whole, signature block included, but not who
  signed it: that is `verifyPublisher()`. See [Security Model](Security-Model#checking-a-whole-file-verify-new-in-180).
- **Test files**, signed under a test root that no release trusts, with the result each must give:
  `spec/fixtures/publisher` in the repository.
- Specification: section 6.9 of the format; User Guide §26.
