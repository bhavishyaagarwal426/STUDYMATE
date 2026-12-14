# Material ingestion — Phase 3

## Request to review

1. A consent-approved student selects a tool and an input method. Each creation request carries a UUID Idempotency-Key.
2. `create_material` takes a per-owner advisory lock, applies reservation limits, and creates a material. Text/topic/URL inputs create their job in the same transaction. File inputs first reserve an opaque owner/UUID path in the private quarantine bucket.
3. The API issues a single-path signed upload capability with upsert disabled. XHR reports actual transferred bytes. The client commits the upload, atomically creating the job. A retry can detect an already-stored object and commit it without overwriting it. The worker still verifies its size and type.
4. A separate Node queue process claims work through `FOR UPDATE SKIP LOCKED`. Its worker child receives only the material UUID and random lease token. The parent renews the lease and can terminate a stalled child; stale tokens cannot publish results.
5. Files must pass ClamAV before signature validation and parsing. No application bypass exists for a missing scanner. Text/topic input has no binary file to scan. URLs use the controlled fetcher.
6. Extraction preserves original page numbers (PDF), slide numbers (PPTX), or a single source-page reference (text/web/image/DOCX). OCR is local to the worker. Source text is never executed, used as a prompt instruction, or rendered as HTML.
7. The worker normalizes text, detects headings with conservative rules, estimates reading duration, and creates overlapping character-bounded chunks that never cross page boundaries. This is not semantic concept extraction or embedding generation; those arrive with the teaching engine.
8. Ready material includes a title, sections, page text, word count, warnings, and a reading-time estimate. Students can rename titles/sections while preserving detected source references. The database checks that references were not invented or duplicated.
9. Confirmation records source readiness for the teaching and study tools. Ingestion itself does not create lessons, quizzes, or revision schedules; those are separate, explicit actions after source confirmation and teaching.

## Job behavior

Statuses are `awaiting_upload`, `queued`, `scanning`, `extracting`, `structuring`, `ready`, `failed`, `cancelled`, and `deleted`. Text and URL jobs omit the file scan. The API and interface show actual persisted state, not an animation-based percentage. The only percentage is measured upload progress.

Leases last 90 seconds and are renewed every 15 seconds. A process crash can be reclaimed up to three attempts. Ordinary extraction errors become actionable failures; adding a corrected material creates a new reservation. A child has a cooperative five-minute timeout; the parent enforces a roughly 310-second deadline and a three-second termination grace. Container memory/CPU limits are also needed because native libraries allocate memory outside the JavaScript heap.

Cancellation removes the job, and publication checks the active lease and owner consent. Jobs for revoked/deleted accounts cannot publish. A queued job may wait indefinitely while the worker is offline; the UI explains this and permits leaving/returning. No completion notification, speculative processing ETA, or fixed 30-second promise is displayed.

## Limits

| Input | Current boundary |
| --- | --- |
| Pasted text | 12,000 characters; the HTTP reader also enforces a byte cap |
| Topic | 300 characters; a request, not a factual source |
| PDF | 100 MB, 500 total pages; selected range must exist |
| Image | 20 MB, 40 million decoded pixels, single image per submission |
| Scanned PDF | At most 20 selected pages that require OCR per job |
| DOCX/PPTX | Bounded ZIP entry count and declared/actual extraction sizes; text only |
| Web | Public HTTPS, port 443, three redirects, 2 MB HTML/plain text |
| Extracted source | 2 MB of text per material |
| Per student | 30 reservations per rolling day; 500 MB active declared file allowance |

The storage reservation allowance is based on declared sizes. Actual sizes are checked after upload; provider-level storage/bandwidth controls and abuse monitoring are still needed. This direct-upload design cannot prevent an attacker from temporarily storing more bytes than declared. Normal failed file jobs enqueue cleanup. Files are never downloadable through the application until a valid ready result exists.

## SSRF boundaries

The URL parser rejects credentials, non-HTTPS protocols, custom ports, and local/special host names. DNS resolution checks every returned address against ipaddr.js public-unicast classification. Each connection pins a validated address while retaining TLS hostname validation. Redirects repeat validation. Requests use no student cookies or authorization, bounded response size, inactivity/total timeouts, and no automatic redirect following. jsdom scripts and external resource loading are disabled; extraction returns plain text through Readability.

These boundaries need staging tests for DNS rebinding, encoded IP literals, IPv4-mapped IPv6, redirects to metadata addresses, unusual content encodings, and slow responses. A worker egress firewall that blocks private ranges provides a second layer. The local checks executed in this environment do not prove live SSRF behavior.

## OCR and document fidelity

Tesseract selects a model from the student's language override and includes English for technical vocabulary. Language model files may download on first use; student images are processed locally. Set OCR_LANG_PATH to preprovisioned traineddata files for predictable offline startup. A writable OS temporary directory caches only model files. Low confidence is a warning, not a guarantee of transcription quality.

Image controls apply EXIF normalization, then a whole/half-image crop, then rotation. They are preset tools, not a freeform editor. There is no multi-image batch, handwriting-specialist model, live scanner, or math OCR yet. Scanned PDF pages are rendered through PDF.js and OCR'd, with original page numbers retained.

Password-protected PDFs return an actionable error asking the owner to unlock a copy locally; passwords are not collected. Tables, multi-column pages, footnotes, equations, rich DOCX layouts, and PPTX speaker notes may lose structure. Text review is therefore a real step. CSV/XLSX/EPUB and automatic YouTube transcripts are not implemented; the UI accepts only listed formats and suggests pasted transcripts for videos.

## Privacy and cleanup

Only the owner can read active material/chunk records, and consent is required. Quarantine has no direct authenticated bucket read/write policies. Download capabilities are created only after owner/ready checks, use attachment mode, and expire after 60 seconds. No source or signed URL is logged.

Hashes permit reuse of an already-parsed result only for the same owner, kind, and options, after the new bytes have been scanned. There is no cross-user private-content cache. Structured source and chunks are private. Live teaching uses bounded lexical retrieval and moderation; vector embeddings and semantic indexing are not implemented.

Removing material immediately hides the row and clears source/chunk text, then queues file cleanup. Deleting an account cascades rows while a trigger preserves cleanup paths in an outbox without an owner FK. The worker cleans immediately when it next polls, then repeats until after a three-hour window to catch late writes through already-issued upload capabilities. This assumes the provider's current signed-upload validity stays under that window; verify it before deployment. Abandoned upload reservations expire after two hours. Storage cleanup is eventual, depends on worker health, and does not claim to erase provider backups.
