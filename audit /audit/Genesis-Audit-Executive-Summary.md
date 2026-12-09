# Genesis website audit — executive summary

**Site:** https://genesis-hacks-rho.vercel.app · **Audited:** 25 Nov 2026 · **Verdict: Needs Significant Improvements**

The new site looks distinctive and works: every route loads, forms validate carefully, there are no console errors or failed requests, and layout shift is near zero. What holds it back is trust and speed on the pages sponsors will judge it by.

## Issue count

| | P0 | P1 | P2 | P3 | Total |
|---|---|---|---|---|---|
| Confirmed | 0 | 5 | 18 | 15 | 38 |
| Potential / unverified | 0 | 1 | 1 | 6 | 8 |
| **Total** | 0 | 6 | 19 | 21 | **46** |

## Fix first

1. **Make the numbers agree.** The partner page, About page and meta description say "100+ hackathons"; the events archive and the homepage say 56 hackathons out of 105 events. The "LIVE · still counting" registrations counter is a static number. 0xGenIgnite is "Organised" in the archive and "Event Partner" on the partner page.
2. **Fix the header.** It is invisible on some dark pages (Delhi '27, Pune, Gallery, 404) and transparent over content on light pages.
3. **Give sponsors something to evaluate.** Example packages with "from ₹" anchors, past sponsor logos, one outcome or quote, an audience breakdown, a prospectus PDF, and a team page with roles and photos.
4. **Prove the forms deliver.** Send one labelled test submission per form (6 forms) before launch — the audit sent none by design.
5. **Lighten the homepage.** PageSpeed mobile 44 (LCP 5.2 s, TBT 3.0 s), desktop TBT 10 s, ~37 phone screens long, a blank black screen after the first scroll, and 5–6 px horizontal overflow on phones.

Also before launch: hide or finish the 30 stub guide articles; add robots.txt and a sitemap; return real 404s; prerender routes so links to /partner preview with their own title and image.

## Scores (PageSpeed Insights, lab)

| Page | Perf (mobile / desktop) | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| / | 44 / 55 | 96 | 100 | 92 |
| /partner | 87 / 98 | 97 | 100 | 92 |

Full report, issue tracker and screenshots accompany this summary.
