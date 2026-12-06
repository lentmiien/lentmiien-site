# Secret vault security contract

Secret vault is a logged-in, owner-scoped notebook for secret data. Admin, family and user receive vault.notes.read and vault.notes.write. Additional individual grants use the shared role evaluator. The generic admin database viewer excludes the vault collection from listing, reading and deletion. There is no administrator override or machine principal. Every database operation uses the authenticated account's immutable MongoDB ID as the document key.

The browser generates a random 64-byte ML-KEM seed. The user backs it up outside the application and presents it locally to unlock. It encrypts all titles and bodies together with ML-KEM-768 and AES-256-GCM before sending a bounded, versioned envelope. A save creates one document per account or atomically replaces the expected revision. The notebook limit is 256 KiB of encoded plaintext. Removing a note and saving removes it from the current envelope. Older ciphertext can remain in deployment backups subject to their normal retention.

PUT requires session CSRF protection, owner identity, read and write capabilities, a small JSON-only parser, exact envelope fields, validated binary lengths and a per-account request limit. Private responses use no-store. The standalone pages use local assets, text-only rendering, a restricted CSP and no analytics or outbound services. Database errors go to the production logger without request data. Tests cover denial, cross-account isolation, stale saves, bounds, cryptographic integrity and round trips.

Deploy over HTTPS with normal session security. Bypass edge caching on /secret-vault and its subpaths. No special Cloudflare exception, environment secret or migration is required. Include the secretvaults collection in encrypted database backups. To rotate a key, unlock the current notebook, generate and back up a new key using the replacement-key flow, then save under that key. Historical backups still require their original key. Rolling back the application can leave the collection in place for later use. Restoring an older valid database snapshot can roll back notes.

Attachments share the notebook's logged-in owner scope and read/write capabilities. Browser mutations require the existing CSRF token. Each notebook can reference eight files of up to 16 MiB each. A fresh random AES-256-GCM key encrypts each file; its key, nonce and original name live inside the encrypted notebook. The server sees random file identifiers, counts and lengths. Downloads return opaque bytes through an owner-scoped endpoint. Back up private_data/secret-vault and MongoDB together from a consistent snapshot. All app instances must share that private filesystem. Save publishes a new attachment directory through the notebook revision check, then retires its predecessor. Following a crash or ambiguous database write, offline maintenance may remove directories unreferenced by MongoDB while writes are stopped.

## Browser measurements

On a Ryzen 5 7600X using headless Chromium 153 on Linux, the median of 21 sequential in-memory operations after three warm-ups was:

| Input | Encrypt | Decrypt |
| --- | ---: | ---: |
| 8 KiB note body, full notebook envelope | 0.3 ms | 0.6 ms |
| 1 MiB file | 2.7 ms | 3.8 ms |
| 16 MiB file | 35.2 ms | 52.6 ms |

The notebook measurement used an already-open vault key pair and included JSON, ML-KEM, AES-GCM and Base64 conversion. File measurements used the attachment functions with a browser File and encrypted Blob, including buffer conversion and AES key import. They exclude file picker, network, database and server disk time. Each save also seals the notebook once.
