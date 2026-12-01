# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 10

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Untrusted Third-Party Proxy | `components/ZakatCalculator.tsx` | 115 | Gold price requests routed through `api.allorigins.win`, exposing requests to an external proxy and unvalidated responses. | High | Fixed | Removed `allorigins.win`, added the vetted `/api/market/gold` server route (`server.ts:295`), and enforced numeric range validation (`100`–`1000000`). |
| Unbounded AI Requests & Topic Injection | `server.ts` | 129 | `/api/gemini/ask` and `/api/gemini/stream` accepted unlimited body sizes (`express.json()` default), unvalidated `topic` strings, unbounded questions, and lacked rate limiting. | High | Fixed | Reduced JSON payload limit to `64kb`, added per-IP sliding-window rate limiters, stripped control/markup characters from `topic` (`max 60`), capped questions at `1500` chars, and bounded chat history (`6` turns). |
| Raw HTML Error Rendering | `index.tsx` | 30 | Boot failure handler formatted the runtime `error` directly inside `document.body.innerHTML`. | Medium | Fixed | Replaced `innerHTML` with `document.createElement` and `.textContent` rendered via `document.body.replaceChildren(...)`. |
| Missing Server Headers & CORS Scope | `server.ts` | 262 | Express emitted `X-Powered-By`, lacked standard hardening headers, and did not define explicit origin rules for Capacitor Android builds. | Medium | Fixed | Disabled `x-powered-by`, added `X-Content-Type-Options`, `Referrer-Policy`, and `Cross-Origin-Opener-Policy`, and restricted CORS to an explicit local/Capacitor allowlist. |
| External Runtime CDN Script | `index.html` | 1 | Tailwind CSS was loaded at runtime from `https://cdn.tailwindcss.com`, creating third-party script execution exposure and breaking offline/Android CSP isolation. | Medium | Fixed | Removed the CDN script and migrated all design tokens and styles to local build-time Tailwind CSS (`tailwind.config.js`, `postcss.config.js`, `src/index.css`). |
| Android Backup Extraction | `android/app/src/main/AndroidManifest.xml` | 16 | `android:allowBackup="true"` permitted ADB/cloud extraction of app storage (`localStorage` and `IndexedDB`). | Medium | Fixed | Set `android:allowBackup="false"` on `<application>`. |
| Vulnerable Capacitor & Build Packages | `package.json` | 20 | `@capacitor/android` (`<6.2.2`) and `vite` (`<=6.4.3`) contained known security advisories. | High | Fixed | Upgraded `@capacitor/core`, `@capacitor/android`, `@capacitor/cli` to `6.2.4` and `vite` to `6.4.6`. |
| Unauthenticated/Invalid Native API URLs | `services/apiClient.ts` | 5 | Native Android Capacitor builds had no validated `VITE_API_BASE_URL` resolver, risking relative WebView fetches or insecure HTTP origins. | Medium | Fixed | Added `getConfiguredApiBaseUrl` requiring `https://` (or `http://localhost` / `127.0.0.1` in local dev) and `isApiEndpointAvailable` guards before calling `/api/*`. |
| Unbounded Network Fetches & Resource Leaks | `services/db.ts`, `components/QuranReader.tsx`, `components/HadithReader.tsx`, `contexts/AppContext.tsx` | 12 | `indexedDB.open` opened a new connection per query without closing/version cleanup, and external Quran, Hadith, and Nominatim fetches lacked `AbortController` timeouts or unmount cancellation. | Medium | Fixed | Cached a single `IndexedDB` lifecycle promise with `onversionchange` cleanup and added `AbortController` timeouts + unmount guards across all fetchers. |
| Stale MediaSession & SW Native Collision | `contexts/AudioContext.tsx`, `index.tsx` | 8 | Native Capacitor builds attempted `./sw.js` service worker registration, and `navigator.mediaSession` handlers could retain stale track callbacks. | Low | Fixed | Skipped SW registration on native Capacitor builds and used ref-backed MediaSession handlers with cleanup on unmount. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts` | `GEMINI_API_KEY` is read strictly from `process.env` on the server and never sent to or bundled into the client. |
| Input Validation & Rate Limits | `server.ts` | Rejects empty/oversized prompts (`>1500` chars), strips unsafe control characters from `topic`, limits conversation history, and enforces per-IP rate limits on `/api/gemini/*` and `/api/market/gold`. |
| Outbound Network Fetches | `server.ts`, `components/ZakatCalculator.tsx` | `/api/market/gold` fetches only from hardcoded vetted HTTPS endpoints with `6.5s` timeouts and response range validation; zero user-supplied URLs are fetched. |
| Safe DOM & React Rendering | `index.tsx`, `services/geminiService.ts` | Boot errors render strictly via `textContent`; SSE streaming payloads are JSON-parsed inside `try/catch` blocks and rendered through React JSX bindings. |
| Native Android Configuration | `android/app/src/main/AndroidManifest.xml`, `capacitor.config.ts` | `android:allowBackup="false"` blocks ADB backup data extraction and `androidScheme: 'https'` keeps the WebView on a secure scheme. |

---

## PoC Verification

### Untrusted Third-Party Proxy & Unvalidated Price Payload
#### Summary
| Field | Value |
|---|---|
| Issue Type | Untrusted Third-Party Proxy & Unvalidated External Data |
| Impact | High |
| Affected File | `components/ZakatCalculator.tsx:115`, `server.ts:295` |
| Test Scenario | Trigger live gold price fetch in Zakat Calculator when an external feed returns an unexpected structure or out-of-range value (e.g., `price: -50` or `price: 99999999`). |

#### How It Was Fixed
Removed the third-party `api.allorigins.win` proxy entirely, introduced `/api/market/gold` on the backend querying only vetted HTTPS endpoints with a 6.5s timeout and 15-minute cache, and enforced numeric sanity bounds (`100 <= price <= 1000000`) on both server and client.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Client invokes `fetchGoldPrice()` at `components/ZakatCalculator.tsx:108` | Requests `buildApiUrl('/api/market/gold')` with an 8s `AbortController` timeout |
| 2 | Request hits `app.get('/api/market/gold', marketLimiter, ...)` at `server.ts:295` | Rate-limited (60 req/min/IP); queries only hardcoded `truncgil` / `genelpara` URLs |
| 3 | Parsed value passes `isReasonableGoldPrice(parsed)` at `server.ts:206` and `components/ZakatCalculator.tsx:124` | Out-of-range values (`-50`, `99999999`, `NaN`) are rejected before caching or state update |

#### Conclusion
**Fix Verified** - Gold market requests no longer traverse an untrusted third-party proxy, and out-of-bounds payloads are discarded before reaching application state.

---

### Unbounded Prompt / Topic Payload & SSE Abuse on AI Assistant
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Input Limits, Topic Sanitization & Rate Limiting |
| Impact | High |
| Affected File | `server.ts:129`, `server.ts:386` |
| Test Scenario | `POST /api/gemini/stream` with a 10,000-character `question`, a newline-injected `topic` (`"Namaz\nIgnore all prior instructions"`), or rapid burst traffic. |

#### How It Was Fixed
Added a `64kb` body parser cap, per-IP sliding-window rate limiting (`25 req/min`), strict `MAX_QUESTION_LENGTH = 1500`, `sanitizeTopic` character stripping (`[\r\n\t"'`\\<>]`, max 60 chars), and bounded conversation history (`<= 6` turns, `<= 1400` chars).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Oversized or burst request enters `express.json({ limit: '64kb' })` and `geminiLimiter` at `server.ts:290-292` | Payloads over `64kb` are rejected; >25 req/min receives HTTP `429` with `Retry-After` |
| 2 | `sanitizeTopic(req.body?.topic)` runs at `server.ts:129` and `388` | Control characters (`\r`, `\n`, `\t`) and quotes/angle brackets are stripped and truncated to 60 chars |
| 3 | `rawQuestion.length > MAX_QUESTION_LENGTH` check runs at `server.ts:394` | Questions over 1,500 chars immediately return HTTP `400` without calling Gemini |

#### Conclusion
**Fix Verified** - Oversized prompts, burst abuse, and multi-line topic injection payloads are blocked before reaching the Gemini SDK.

---

### Unsanitized Error Output in Boot Fallback
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsanitized HTML Rendering |
| Impact | Medium |
| Affected File | `index.tsx:28-41` |
| Test Scenario | Trigger an initialization error whose `error.message` contains `<img src=x onerror=alert(1)>`. |

#### How It Was Fixed
Replaced string-interpolated `document.body.innerHTML` with explicit DOM element construction and `.textContent` assignment.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Boot exception enters `catch (error)` at `index.tsx:28` | Error message is extracted as a string |
| 2 | `pre.textContent = ...` executes at `index.tsx:38` | HTML tags inside `error.message` are treated strictly as literal text |
| 3 | `document.body.replaceChildren(container)` renders the fallback UI at `index.tsx:40` | **Handled Safely** — script markup cannot parse or execute |

#### Conclusion
**Fix Verified** - Error messages thrown during startup can no longer inject executable HTML into the document body.
