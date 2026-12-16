# Security Summary

**Reviewed Files**: 39
**Issues Resolved**: 10 (plus 1 `Needs Follow-Up` item requiring external Supabase access)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Third-Party Script Integrity | `index.html` (and 14 other public HTML pages) | 120 | The Supabase browser SDK loaded from jsDelivr without an integrity hash, allowing tampered CDN responses to run unchecked. | Medium | Fixed | Added `integrity="sha384-..."` and `crossorigin="anonymous"` to every public and admin Supabase SDK script tag, and aligned all local script versions. |
| Static Article Template CDN & Bold Output | `templates/artikel.html`, `scripts/bangun-halaman.mjs` | 33, 191 | The static article build template loaded the runtime Tailwind CDN script without SRI, omitted `integrity` on the Supabase SDK tag, missed `himpalubi-helpers.js`, and rendered raw `**...**` markers on generated pages. | Medium | Fixed | Replaced runtime Tailwind CDN and inline config with precompiled `css/tailwind.css` and `css/style.css?v=7.9`, added `integrity="sha384-..."` to `supabase-js`, loaded `himpalubi-helpers.js`, rendered `**bold**` safely with HTML escaping via `formatTeksDenganTebalHtml`, and stripped `**` from descriptions. |
| HTTP Security Headers & Path Handling | `server.js` | 14 | Responses lacked `Content-Security-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, a dedicated `/favicon.ico` route, and a generic error handler; the blocker also did not inspect raw URLs for double-encoded traversal or trailing slashes. | Medium | Fixed | Added scoped CSP (without frame-blocking directives so embedded previews stay functional), `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, a generic 400/500 handler, and hardened `apakahJalurServerDiblokir` against null bytes, `%252e`/`%252f`/`%255c`, `..`, trailing slashes, and internal file extensions. |
| Admin Action IDs, OAuth & Uploads | `js/admin.js` | 52, 924, 986, 2053 | Inline `onclick` handlers embedded database IDs without strict character filtering; photo uploads did not check a strict raster MIME allowlist; OAuth popup messaging did not verify `event.source` and relied on prefix matching. | High | Fixed | Filtered all 29 inline handler IDs with `idJsAman`, restricted photo uploads to raster image types (blocking SVG) with object URL cleanup, checked `event.source === popup`, and validated OAuth URLs strictly against `https:` Supabase or Google origins without credentials. |
| Admin Spreadsheet Library & Import Guard | `admin/dashboard.html`, `js/admin.js`, `js/vendor/xlsx.full.min.js` | 1832, 2410 | The admin import/export tool loaded `xlsx@0.18.5` from jsDelivr (an older release with known upstream parser advisories) and parsed uploaded buffers without checking the file extension or disabling formula/HTML parsing. | Low | Fixed | Replaced the external CDN script with self-hosted official SheetJS CE `xlsx@0.20.3` (`js/vendor/xlsx.full.min.js`), enforced `.xlsx`/`.xls`/`.csv` extension validation before reading, and passed `{ cellFormula: false, cellHTML: false, sheetStubs: false }` to `XLSX.read`. |
| Spreadsheet Formula Injection | `js/himpalubi-helpers.js` | 528 | Spreadsheet export sanitization did not guard leading whitespace, tabs, newlines, or pipe characters placed before formula prefixes (`=`, `+`, `-`, `@`). | Medium | Fixed | Updated `amankanSelExcel` (used by `js/admin.js:5067`) to prefix a leading apostrophe whenever text begins with `\t`, `\r`, `\n`, or optional whitespace followed by `=`, `+`, `-`, `@`, or `|`. |
| Link Encoding & URL Validation | `js/public.js` | 570, 1206, 2902, 2991 | Search links, card links, and canonical detail URLs interpolated raw record IDs; share links and `emptyState` button links did not consistently enforce escaping or safe scheme validation. | Medium | Fixed | Escaped share links, added `encodeURIComponent` across all `detail.html` card/search/canonical links (with `data-base` prefixes in search), stripped `**` in detail meta descriptions, and validated `emptyState` button targets via `hrefInternalAtauHttpAman`. |
| Fail-Closed Access & Registration | `admin/dashboard.html`, `js/public.js`, `berita.html` | 1848, 2626, 148 | Unexpected errors inside `wajibLogin()` logged a warning and continued initializing the dashboard; registration status re-check could fail open; article link copying used a blocking `alert()`. | Medium | Fixed | Made `wajibLogin()` halt and display `tampilkanLayarGagalVerifikasi()` (or redirect to `login.html`) on error, made the `pasangFormPendaftaran` re-check fail closed, and replaced `alert()` with non-blocking `tampilkanToast()`. |
| External Tab Isolation | `index.html`, `partials/footer.html`, `js/public.js` | 1 | Several `target="_blank"` links used only `rel="noopener"` or omitted `noreferrer`, and unconfigured social links used `href="#"`. | Low | Fixed | Applied `rel="noopener noreferrer"` across active templates and scripts, removed placeholder `href="#"` targets, and hid unconfigured social links until hydrated. |
| Edge Function Input & Error Handling | `supabase/functions/reset-password-admin/index.ts` (and `reset-password/index.ts`) | 77, 89, 107 | Malformed JSON bodies threw unhandled errors, passwords had no upper length cap, and raw internal error text could be returned in HTTP responses. | Low | Fixed | Returned HTTP 400 on invalid JSON, enforced password length between 8 and 128 characters, and returned generic Indonesian error messages while logging internal details server-side. Redeploy both functions to your Supabase project so the updated code runs live. |
| Database Registration Closure Check | `sql/schema_lengkap.sql` | 681 | The public `INSERT` policy on `pendaftaran` validates fields and pending status, but does not verify `pengaturan.pendaftaran_dibuka = true`, so direct API calls could still submit while closed. | Medium | Needs Follow-Up | Prepared `sql/migrasi_tahap27_keamanan_pendaftaran.sql` (and `sql/rollback_tahap27.sql`) requiring `pendaftaran_dibuka = true` in the insert policy. Because this workspace has no admin database credentials, run this migration directly in the Supabase SQL Editor to activate it on the live project. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `js/supabaseClient.js`, `supabase/functions/` | Only the public Supabase publishable anon key is shipped to the browser; `SUPABASE_SERVICE_ROLE_KEY` is read strictly from server environment variables (`Deno.env.get`), and deploy tokens remain inside Supabase Vault. |
| Anonymous Table Isolation | Live Supabase RLS (read-only probe) | Anonymous requests to `admin_activity_log`, `admin_undangan`, `admin_users`, `anggota`, `aspirasi`, and `pendaftaran` return HTTP 401; only intended public content tables return HTTP 200. |
| Admin Google Sign-In & `anggota.nim` | `js/admin.js`, `sql/migrasi_tahap25_keamanan_google_dan_rls.sql` | Non-admin Google accounts are signed out immediately and blocked by database RLS; invited admins must activate via `aktivasi_admin_google(p_kode)` with a verified email and 12-character invite code. |
| Edge Function Authorization | `supabase/functions/reset-password-admin/index.ts`, `reset-password/index.ts` | Both functions verify the request `Origin` against `ALLOWED_ORIGIN`, authenticate the Bearer token with `getUser()`, require `admin_users.peran === "utama"`, validate UUID format, block self-resets, and verify the target is an admin. |
| Parameterized Search Queries | `js/public.js` | Global search escapes `%`, `_`, and `\` before issuing parameterized Supabase `.ilike()` queries without string-interpolated `.or()` filters. |
| Dependency Audit | `package.json`, `bun.lock` | Read-only `bun audit` reported 0 vulnerabilities across 65 checked packages. |
| Internal Build Output Filtering | `scripts/bangun-halaman.mjs` | Excludes internal folders, SQL migrations, markdown notes, tests, scripts, and dotfiles when assembling static release output. |

---

## PoC Verification

### Double-Encoded Path Traversal & Trailing-Slash Internal File Access

#### Summary
| Field | Value |
|---|---|
| Issue Type | Path Traversal / Internal File Exposure |
| Impact | Medium |
| Affected File | `js/himpalubi-helpers.js:475`, `server.js:46` |
| Test Scenario | `GET /%252e%252e/package.json`, `GET /server.js/`, `GET /index.html%00.png`, `GET /himpalubi/sql/migrasi_tahap27_keamanan_pendaftaran.sql` |

#### How It Was Fixed
The HTTP middleware checks both Express's normalized `req.path` and the raw `req.originalUrl` path portion using `apakahJalurServerDiblokir`, which blocks null bytes, double-encoded traversal sequences, `..` segments, trailing slashes on internal filenames, and internal source/config extensions before static file serving runs.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request enters middleware at `server.js:39` and extracts `rawPath` at `server.js:46` | Raw and parsed paths are captured |
| 2 | `apakahJalurServerDiblokir` runs at `js/himpalubi-helpers.js:477-493` (rejecting `%00`, `%252e`, `..`) and strips trailing slashes at line `490` before matching `berkasRootDiblokir` / `dirDiblokir` / extensions at lines `495-523` | Returns `true` for every test payload |
| 3 | Middleware returns `res.status(404).sendFile(NOT_FOUND_PATH)` at `server.js:48` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Internal configuration, source, and migration files cannot be downloaded via traversal sequences, double-encoding, null bytes, or trailing slashes.

### Malicious Record ID in Admin Inline Action Handlers

#### Summary
| Field | Value |
|---|---|
| Issue Type | Script Injection in Inline Attribute |
| Impact | High |
| Affected File | `js/admin.js:52`, `js/himpalubi-helpers.js:535` |
| Test Scenario | Record ID `"1');alert(1)//"` or `'abc" onclick="alert(1)'` rendered into an admin table row action button |

#### How It Was Fixed
Added `idAtributAman` permitting only 1 to 128 alphanumeric, underscore, or hyphen characters (`UUID` and numeric/slug IDs), and wrapped all 29 inline `onclick` ID interpolations in `js/admin.js` with `idJsAman`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Row renderer passes the record ID to `idJsAman` at `js/admin.js:52` | Input enters allowlist check |
| 2 | `idAtributAman` evaluates `/^[A-Za-z0-9_-]{1,128}$/` at `js/himpalubi-helpers.js:537` | Quotes, parentheses, slashes, and spaces fail validation; returns `""` |
| 3 | Template renders `onclick="...('')"` with no break-out characters | **Handled Safely** |

#### Conclusion
**Fix Verified** - Unexpected characters in record identifiers can no longer break out of inline admin handler arguments or inject executable script.

### Whitespace-Padded Formula Injection in Excel Export

#### Summary
| Field | Value |
|---|---|
| Issue Type | Spreadsheet Formula Injection |
| Impact | Medium |
| Affected File | `js/himpalubi-helpers.js:528`, `js/admin.js:5067` |
| Test Scenario | Cell values `' =HYPERLINK("https://contoh.id")'`, `'\t=1+1'`, and `'|calc'` |

#### How It Was Fixed
Updated `amankanSelExcel` to neutralize any string starting with a tab, carriage return, newline, or optional whitespace followed by `=`, `+`, `-`, `@`, or `|` by prepending an apostrophe so spreadsheet apps treat the cell as plain text.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Export builder forwards cell string to `amankanSelExcel` at `js/admin.js:5067` | Input enters sanitizer |
| 2 | Guard at `js/himpalubi-helpers.js:530` checks `/^[\t\r\n]/` and `/^\s*[=+\-@|]/` | Pattern matches whitespace-padded and control-prefixed formulas |
| 3 | Function returns `"'" + v` (verified in `tests/himpalubi.test.mjs`) | **Handled Safely** |

#### Conclusion
**Fix Verified** - Exported member and applicant fields are stored as literal text even when formula characters are preceded by spaces, tabs, or line breaks.

### SVG File Upload in Admin Media Forms

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe Image File Type Upload |
| Impact | Medium |
| Affected File | `js/admin.js:2053`, `js/admin.js:2084` |
| Test Scenario | Selecting or uploading a file with MIME type `image/svg+xml` in an admin photo input |

#### How It Was Fixed
Added strict raster MIME-type validation (`JPG`, `PNG`, `WebP`, `GIF`, `AVIF`) in both photo preview (`pasangPratinjauFoto`) and upload (`unggahFotoJikaAda`), paired with existing `urlGambarAman` rejection of `data:image/svg+xml` and canvas re-encoding to `image/jpeg` before storage upload.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Admin selects an `image/svg+xml` file and triggers upload via `unggahFotoJikaAda` at `js/admin.js:2048` | File enters validation guard |
| 2 | `apakahFileFotoAman(fileAsli)` evaluates the raster allowlist at `js/admin.js:2053` | Returns `false` for SVG |
| 3 | Function throws a descriptive Indonesian error at `js/admin.js:2054` before any compression or storage request | **Handled Safely** |

#### Conclusion
**Fix Verified** - Script-capable SVG images are rejected before preview rendering or upload to Supabase Storage.

### Untrusted Redirect URL & Forged Popup Message in Google OAuth Flow

#### Summary
| Field | Value |
|---|---|
| Issue Type | Open Redirect / Untrusted Cross-Window Message |
| Impact | High |
| Affected File | `js/admin.js:924`, `js/admin.js:986`, `js/himpalubi-helpers.js:540` |
| Test Scenario | OAuth response URL `https://jqdobmeghtqhljfeorfm.supabase.co.evil.com/auth` or `postMessage` from an unrelated window |

#### How It Was Fixed
Verified `event.source === popup` alongside `event.origin === window.location.origin` in the OAuth message listener, and replaced prefix checks with strict `URL` origin matching in `urlOauthSupabaseAman` (allowing only `https:` Supabase project origin or `https://accounts.google.com` with no embedded credentials), plus the same origin check in the inline fallback.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Callback URL reaches `js/admin.js:986` before assigning `popup.location.href` | URL enters origin check |
| 2 | `urlOauthSupabaseAman` parses the URL at `js/himpalubi-helpers.js:542-549` and compares `target.origin` against the allowlist set | Look-alike domain fails strict origin equality; returns `""` |
| 3 | `js/admin.js:989-996` aborts, cleans up listeners, closes the popup, and displays an error message without navigating | **Handled Safely** |

#### Conclusion
**Fix Verified** - Only genuine Supabase or Google HTTPS origins can open in the admin OAuth popup, and messages from other windows are ignored.

### Self-Hosted Spreadsheet Parser & Extension Guard

#### Summary
| Field | Value |
|---|---|
| Issue Type | Outdated Third-Party Parser & Unchecked Import Extension |
| Impact | Low |
| Affected File | `admin/dashboard.html:1832`, `js/admin.js:2410`, `js/vendor/xlsx.full.min.js` |
| Test Scenario | Loading `admin/dashboard.html` and importing a renamed `.html` or `.xlsx` workbook containing a formula cell (`=1+1`) |

#### How It Was Fixed
Replaced the external `xlsx@0.18.5` CDN tag with the verified self-hosted SheetJS CE `0.20.3` bundle under `js/vendor/xlsx.full.min.js` (served under `script-src 'self'`), added an allowlist check for `.xlsx`, `.xls`, and `.csv` filenames before calling `file.arrayBuffer()`, and called `XLSX.read(data, { cellFormula: false, cellHTML: false, sheetStubs: false })`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `admin/dashboard.html:1832` loads `../js/vendor/xlsx.full.min.js?v=0.20.3` | `window.XLSX.version` resolves to `0.20.3` without contacting external CDNs |
| 2 | Selecting `payload.html` hits the extension guard at `js/admin.js:2410` | Rejected immediately with a clear Indonesian message and cleared input |
| 3 | Selecting a valid `.xlsx` workbook parses via `js/admin.js:2420` with `cellFormula: false` and `cellHTML: false` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Admin spreadsheet import/export runs on self-hosted `xlsx@0.20.3` with extension filtering, 5 MB / 500-row caps, and formula/HTML parsing disabled.

### Static Article Template Without External Tailwind CDN

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unpinned Runtime Script & Unescaped Markdown Markers |
| Impact | Medium |
| Affected File | `templates/artikel.html:33`, `templates/artikel.html:178`, `scripts/bangun-halaman.mjs:190` |
| Test Scenario | Generating a static article via `node scripts/bangun-halaman.mjs --contoh=...` containing `**Pada hari ini**` and `**<script>alert(1)</script>**` |

#### How It Was Fixed
Removed the `cdn.tailwindcss.com/3.4.17` runtime compiler and inline config from `templates/artikel.html`, replaced them with precompiled `css/style.css?v=7.9` and `css/tailwind.css?v=1.0`, added `integrity="sha384-..."` and `crossorigin="anonymous"` to `@supabase/supabase-js@2.117.3`, included `js/himpalubi-helpers.js`, and routed `scripts/bangun-halaman.mjs` body/description formatting through `formatTeksDenganTebalHtml` and `bersihkanPenandaTebal`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `templates/artikel.html` is checked by `tests/himpalubi.test.mjs` | No `cdn.tailwindcss.com` tag; `css/tailwind.css` and Supabase SRI are present |
| 2 | `scripts/bangun-halaman.mjs` formats paragraphs through `formatTeksDenganTebalHtml` and strips `**` from descriptions | `<script>` is escaped as `&lt;script&gt;`, `**Pada hari ini**` becomes `<strong>Pada hari ini</strong>` |
| 3 | Output HTML matches the site CSP and loads cleanly without third-party script compilation | **Handled Safely** |

#### Conclusion
**Fix Verified** - Static generated article pages match the hardened styling, SRI, and safe bold-text rendering used across the rest of the site.
