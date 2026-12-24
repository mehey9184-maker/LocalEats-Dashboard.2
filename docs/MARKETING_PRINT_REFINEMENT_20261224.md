# Marketing print refinement — 24 December 2026
Owner-approved follow-up to the actual sample A4 review (simulated reviewer, not real customers).
- Golden Hour: larger A4 hero, single clean title treatment, price appears only in the menu row. No item thumbnails.
- Classic: measured short A4 spacing, a slightly more visible faint watermark, dotted leaders, right-aligned exact prices. Recommend A5 when there are only a few dishes; avoid filling space with decoration.
- Both: “Scan to see the menu” above the short website; pickup/pay at shop remains conditional. Branded QR and actual shop-scoped PDF link stay intact.
- Photo cleanup: bound exposure, apply equal-channel headroom to avoid newly clipping saturated food colours, lower sharpening and skip noisy/strong edges. Original is retained; no generative repair or promise of perfect blur recovery.
- All processing stays local; no added API requests, data or publication. No change to price, catalog source, payment or ordering.
- Isolated Cloudflare preview: https://99285002.localeats-ui-stress-preview.pages.dev/marketing.html (fictional menu and sample food).
- Verified 44 marketing tests; TypeScript passed and isolated preview build passed. Actual exported Golden A4, Classic A4 and Classic A5 each one page, prices R25/R35/R19.50/R12 occur exactly once. Long Classic A4 42-item menu exported two pages, 42 prices present. Rendered QR on all five pages decodes to exact shop URL; both hyperlinks scoped correctly, text within page bounds. Physical print scanning and real customer feedback still unverified. Photo colour checks use synthetic pixels, not every possible photo.
- Production unchanged. Preserve user review and all checks before merge.
