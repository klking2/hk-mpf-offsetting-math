# Hong Kong MPF Offsetting Abolition & 25-Year SSA Math Core (`hk-mpf-offsetting-math`)

> **Live Interactive Web App & Zero-Upload CSV Batch Calculator:**
> - **繁體中文版精算總台：** https://hklspcalc.com/
> - **English Main Calculator:** https://hklspcalc.com/en/

Zero-dependency TypeScript statutory calculation library (`esm`, `cjs`, browser IIFE, and `.d.ts`) + **26 Golden-Math test cases** covering Hong Kong's abolition of MPF offsetting, the 25-year Subsidy Scheme (SSA), and the 2026 "468" continuous contract amendment.

## Quick Links (Free Client-Side Web Tools)

- **25-Year SSA Dual-Track Schedule:** [繁體中文](https://hklspcalc.com/ssa-25-year-subsidy-table/) · [English](https://hklspcalc.com/en/ssa-25-year-subsidy-schedule/)
- **2026 "468" Part-Time Screener:** [繁體中文](https://hklspcalc.com/468-continuous-contract-calculator/) · [English](https://hklspcalc.com/en/hk-468-continuous-contract-rule-2026/)
- **HKAS 19 / SME-FRS Year-End Provision Guide:** [繁體中文](https://hklspcalc.com/sme-frs-hkas19-lsp-provision-guide/) · [English](https://hklspcalc.com/en/hkas19-lsp-provision-hong-kong/)
- **Formula Methodology & Sources:** [繁體中文](https://hklspcalc.com/methodology/) · [English](https://hklspcalc.com/en/methodology/)

## Statutory Rules Covered

1. **Abolition of MPF Offsetting (`2025-05-01` Transition Split)**
   - Pre-transition service (eligible for employer mandatory + voluntary MPF offsetting) vs Post-transition service (mandatory MPF cannot offset; voluntary MPF still offsets).
   - Enforces the `HK$22,500` monthly wage ceiling (`2/3` ratio) and `HK$390,000` aggregate SP/LSP statutory cap.
   - Includes the **Employee "No Worse-Off" Shortfall Check** comparing dual-portion outcomes against legacy full pre-transition rules.
   - Supports both `last_month` and `avg_12m` wage basis selection.
2. **25-Year Subsidy Scheme (SSA, `2025–2050`) Dual-Track Model**
   - Tracks cumulative net post-transition SP/LSP against the **HK$500,000 annual employer threshold**.
   - **Within HK$500,000:** Applies Years 1–9 per-employee employer caps (`HK$3,000` in Years 1–3, scaling across Years 4–9) and Years 10–25 percentage ratios.
   - **Above HK$500,000:** Removes employer per-head caps and enforces the **Year 13 (`2037-05-01`) zero-subsidy cliff** (`0%` government subsidy thereafter).
   - Evaluates statutory SSA exclusions (e.g., age 65+ on transition/hire, domestic helpers, cohabiting family members, full-period under-18).
3. **2026 "468" Continuous Contract Rule (`2026-01-18`)**
   - Screens both the rolling 4-week `68-hour` aggregate rule and legacy weekly thresholds (`418` pre-2026-01-18 vs `468` on/after `2026-01-18`, non-retrospective).
4. **TransitionEase 3-Month Claim Deadline & Batch CSV Helpers**
   - Computes the statutory 3-month claim window (`calcTransitionEaseDeadline`), exports RFC-5545 `.ics` calendar reminders (`generateDeadlineIcs`), and parses/exports UTF-8 BOM CSV checklists (`parseRosterCsv`, `exportTransitionEaseChecklistCsv`).

## Usage

```ts
import {
  calcHkEmployeeCase,
  calcHkCompanyRoster,
  checkRule468,
} from "hk-mpf-offsetting-math";

const caseResult = calcHkEmployeeCase({
  joinDate: "2020-05-01",
  terminationDate: "2027-09-30",
  preWage: 22500,
  postWage: 24000,
  wageBasis: "last_month",
  mpfMandatory: 65000,
  mpfVoluntary: 0,
  cumulativeBefore: 0,
  schemeYear: 3,
});

console.log({
  govSubsidy: caseResult.govSubsidy,
  totalEmployerCash: caseResult.totalEmployerCash,
  worseOffShortfall: caseResult.worseOffShortfall,
});

// 2026 "468" part-time continuous contract check
const partTimeCheck = checkRule468([16, 18, 17, 17], "2026-02-15");
console.log(partTimeCheck); // eligible: true, qualifiedBy: "ROLLING_68H"

// Company-wide cumulative HK$500k threshold simulation
const rosterSummary = calcHkCompanyRoster([
  { preYears: 5, postYears: 2, preWage: 20000, postWage: 21000, mpfMandatory: 30000 },
], 1);
console.log(rosterSummary);
```

## Build & Run the 26 Statutory Verification Tests

```bash
npm install
npm test
```

Runs esbuild + TypeScript declaration generation, followed by `tests/test_golden_math_v2.py` verifying Labour Department worked examples, Years 1–25 within/above `HK$500,000` edge cases, 200-row batch throughput, RFC-5545 `.ics` clamping, and UTF-8 BOM CSV parsing/export.

## License & Disclaimer

- Released under the [MIT License](./LICENSE).
- **Disclaimer:** Unofficial open-source reference library and web tool (`https://hklspcalc.com/`), not affiliated with the Hong Kong Labour Department, MPFA/eMPF, or TransitionEase (`offsettingsubsidy.gov.hk`). Calculations do not constitute legal or practising accounting advice; verify final statutory filings against official Labour Department notices.
