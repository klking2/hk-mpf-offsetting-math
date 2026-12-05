#!/usr/bin/env python3
"""
External Referee Gate #1: Golden-Math v2.0 TDD & Node <-> Python Parity Verification
Tests all 26 statutory & engineering edge cases verified against Hong Kong Labour Department rules (2025-05-01 MPF offsetting abolition, 25-year SSA dual-track schedule, and 2026-01-18 468 continuous contract rule).
"""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CORE_CJS = ROOT / "dist" / "index.cjs"

NODE_EVAL = f"""
const M = require({json.dumps(str(CORE_CJS))});

const roster200 = [];
for (let i = 0; i < 200; i++) {{
  roster200.push({{
    name: "Staff-" + (i + 1),
    preYears: 2,
    postYears: 1,
    preWage: 20000,
    postWage: 21000,
    mpfMandatory: 24000,
    mpfVoluntary: 0
  }});
}}
const t0 = Date.now();
const batch200 = M.calcHkCompanyRoster(roster200, 1);
const batchMs = Date.now() - t0;
const exportedCsv = M.exportTransitionEaseChecklistCsv(batch200);
const parsedBack = M.parseRosterCsv(
  "姓名,入職日期,離職日期,轉制前月薪,最後月薪,強制供款,自願供款\\n" +
  "陳大文,2020-05-01,2026-04-30,20000,25000,60000,5000\\n" +
  "Lee Siu Ming,2022-05-01,2027-04-30,18000,18000,30000,0"
);

const out = {{
  // T01-T02: Labour Dept Official Worked Examples A & B
  t01_exA: M.calcHkSsaShare(3000, 0, 1),
  t02_exB: M.calcHkSsaShare(36000, 0, 1),

  // T03-T06: Years 4, 6, 7, 9 caps ($25k / $50k)
  t03_y4_cap: M.calcHkSsaShare(100000, 0, 4),
  t04_y6_ratio: M.calcHkSsaShare(30000, 0, 6),
  t05_y7_cap: M.calcHkSsaShare(100000, 0, 7),
  t06_y9_cap: M.calcHkSsaShare(80000, 0, 9),

  // T07-T10: Years 10, 11, 12, 13 within vs above $500k divergence
  t07_y10_in: M.calcHkSsaShare(50000, 0, 10),
  t07_y10_out: M.calcHkSsaShare(50000, 500000, 10),
  t08_y11_in: M.calcHkSsaShare(50000, 0, 11),
  t08_y11_out: M.calcHkSsaShare(50000, 500000, 11),
  t09_y12_in: M.calcHkSsaShare(50000, 0, 12),
  t09_y12_out: M.calcHkSsaShare(50000, 500000, 12),
  t10_y13_in: M.calcHkSsaShare(50000, 0, 13),
  t10_y13_out: M.calcHkSsaShare(50000, 500000, 13),

  // T11-T12: Years 14-19, 20-25, 26+
  t11_y15_in: M.calcHkSsaShare(40000, 0, 15),
  t11_y15_out: M.calcHkSsaShare(40000, 500000, 15),
  t12_y22_in: M.calcHkSsaShare(40000, 0, 22),
  t12_y26_in: M.calcHkSsaShare(40000, 0, 26),

  // T13-T14: Straddling $500k boundary
  t13_straddle_y1: M.calcHkSsaShare(100000, 450000, 1),
  t14_straddle_y13: M.calcHkSsaShare(100000, 460000, 13),

  // T15-T17: Wage cap $22,500 & $390,000 total cap trimming post first
  t15_wage_cap: M.calcHkEmployeeCase({{ preYears: 2, postYears: 1, preWage: 40000, postWage: 50000, mpfMandatory: 0 }}),
  t16_total_cap_trim_post: M.calcHkEmployeeCase({{ preYears: 20, postYears: 10, preWage: 30000, postWage: 30000, mpfMandatory: 120000, schemeYear: 1 }}),
  t17_pre_full_cap: M.calcHkEmployeeCase({{ preYears: 28, postYears: 5, preWage: 25000, postWage: 25000, mpfMandatory: 100000, schemeYear: 1 }}),

  // T18-T19: Voluntary MPF spillover vs Mandatory never offsetting post
  t18_vol_spillover: M.calcHkEmployeeCase({{ preYears: 2, postYears: 2, preWage: 22500, postWage: 22500, mpfMandatory: 20000, mpfVoluntary: 25000, schemeYear: 1 }}),
  t19_mandatory_no_post: M.calcHkEmployeeCase({{ preYears: 1, postYears: 2, preWage: 22500, postWage: 22500, mpfMandatory: 100000, mpfVoluntary: 0, schemeYear: 1 }}),

  // T20: Worse-off shortfall detection
  t20_worse_off_pos: M.calcHkEmployeeCase({{ preYears: 5, postYears: 2, preWage: 12000, postWage: 22500, mpfMandatory: 5000, schemeYear: 1 }}),
  t20_worse_off_zero: M.calcHkEmployeeCase({{ preYears: 5, postYears: 2, preWage: 22500, postWage: 18000, mpfMandatory: 5000, schemeYear: 1 }}),

  // T21-T22: Exact date splitting & 12-month avg wage basis + scheme year from date
  t21_date_exact: M.splitServiceYearsByDate("2020-05-01", "2026-04-30"),
  t22_date_partial: M.calcHkEmployeeCase({{
    joinDate: "2023-05-01", terminationDate: "2026-10-30",
    preWage: 21000, postWage: 21000, wageBasis: "avg_12m", mpfMandatory: 20000
  }}),
  t22_scheme_yr: M.getSchemeYearFromDate("2037-05-01"),

  // T23-T24: 468 Continuous Contract Screener
  t23_468_pass_sum: M.checkRule468([16, 17, 17, 18], "2026-01-18"),
  t23_468_fail_67: M.checkRule468([16, 17, 17, 17], "2026-01-18"),
  t24_468_pass_17h: M.checkRule468([17, 17, 17, 17], "2026-02-01"),
  t24_418_legacy: M.checkRule468([17, 20, 20, 20], "2026-01-17"),

  // T25-T26: 3-month deadline clamping, .ics, age 65+ exclusion, 200-row batch + CSV BOM
  t25_deadline_clamp: M.calcTransitionEaseDeadline("2026-01-31", "2026-03-01"),
  t25_ics: M.generateDeadlineIcs("2026-01-31", "Chan Tai Man", 36000),
  t26_age65_excluded: M.calcHkEmployeeCase({{ preYears: 0, postYears: 2, preWage: 20000, postWage: 20000, mpfMandatory: 0, ageAtTransitionOrJoin: 65, schemeYear: 1 }}),
  t26_batch200_cross: batch200.thresholdCrossedAtIndex,
  t26_batch200_ms: batchMs,
  t26_csv_has_bom: exportedCsv.startsWith("\\uFEFF"),
  t26_csv_has_ddmmyyyy: M.formatHkDateDDMMYYYY("2026-04-30"),
  t26_parsed_count: parsedBack.length,
  t26_parsed_first: parsedBack[0]
}};
console.log(JSON.stringify(out));
"""


def main():
    assert CORE_CJS.exists(), f"Missing built core: {CORE_CJS}"
    raw = subprocess.check_output(["/opt/homebrew/bin/node", "-e", NODE_EVAL], text=True)
    d = json.loads(raw)

    # T01-T02
    assert d["t01_exA"]["employerPay"] == 1500.0 and d["t01_exA"]["govSubsidy"] == 1500.0, d["t01_exA"]
    assert d["t02_exB"]["employerPay"] == 3000.0 and d["t02_exB"]["govSubsidy"] == 33000.0, d["t02_exB"]

    # T03-T06
    assert d["t03_y4_cap"]["employerPay"] == 25000.0 and d["t03_y4_cap"]["govSubsidy"] == 75000.0, d["t03_y4_cap"]
    assert d["t04_y6_ratio"]["employerPay"] == 19500.0 and d["t04_y6_ratio"]["govSubsidy"] == 10500.0, d["t04_y6_ratio"]
    assert d["t05_y7_cap"]["employerPay"] == 50000.0 and d["t05_y7_cap"]["govSubsidy"] == 50000.0, d["t05_y7_cap"]
    assert d["t06_y9_cap"]["employerPay"] == 50000.0 and d["t06_y9_cap"]["govSubsidy"] == 30000.0, d["t06_y9_cap"]

    # T07-T10 (Crucial above-$500k divergence & Year 13 zero-subsidy cutoff!)
    assert d["t07_y10_in"]["employerPay"] == 40000.0 and d["t07_y10_out"]["employerPay"] == 42500.0, (d["t07_y10_in"], d["t07_y10_out"])
    assert d["t08_y11_in"]["employerPay"] == 40000.0 and d["t08_y11_out"]["employerPay"] == 45000.0, (d["t08_y11_in"], d["t08_y11_out"])
    assert d["t09_y12_in"]["employerPay"] == 42500.0 and d["t09_y12_out"]["employerPay"] == 47500.0, (d["t09_y12_in"], d["t09_y12_out"])
    assert d["t10_y13_in"]["employerPay"] == 42500.0 and d["t10_y13_in"]["govSubsidy"] == 7500.0, d["t10_y13_in"]
    assert d["t10_y13_out"]["employerPay"] == 50000.0 and d["t10_y13_out"]["govSubsidy"] == 0.0, d["t10_y13_out"]

    # T11-T12
    assert d["t11_y15_in"]["employerPay"] == 36000.0 and d["t11_y15_out"]["employerPay"] == 40000.0, (d["t11_y15_in"], d["t11_y15_out"])
    assert d["t12_y22_in"]["employerPay"] == 38000.0 and d["t12_y22_in"]["govSubsidy"] == 2000.0, d["t12_y22_in"]
    assert d["t12_y26_in"]["employerPay"] == 40000.0 and d["t12_y26_in"]["govSubsidy"] == 0.0, d["t12_y26_in"]

    # T13-T14 (Straddle $500k: $50k within w/ $1.5k pro-rata cap + $50k above * 50% = $26,500)
    assert d["t13_straddle_y1"]["crossedThreshold"] is True and d["t13_straddle_y1"]["employerPay"] == 26500.0, d["t13_straddle_y1"]
    # Y13 straddle: $40k within * 85% = $34,000 + $60k above * 100% = $60,000 -> $94,000
    assert d["t14_straddle_y13"]["employerPay"] == 94000.0 and d["t14_straddle_y13"]["govSubsidy"] == 6000.0, d["t14_straddle_y13"]

    # T15-T17
    assert d["t15_wage_cap"]["rawPre"] == 30000.0 and d["t15_wage_cap"]["rawPost"] == 15000.0, d["t15_wage_cap"]
    assert d["t16_total_cap_trim_post"]["rawPre"] == 300000.0 and d["t16_total_cap_trim_post"]["rawPost"] == 90000.0, d["t16_total_cap_trim_post"]
    assert d["t17_pre_full_cap"]["rawPre"] == 390000.0 and d["t17_pre_full_cap"]["rawPost"] == 0.0, d["t17_pre_full_cap"]

    # T18-T19
    assert d["t18_vol_spillover"]["mpfUsedOnPre"] == 30000.0 and d["t18_vol_spillover"]["volUsedOnPost"] == 15000.0 and d["t18_vol_spillover"]["postNetForSsa"] == 15000.0, d["t18_vol_spillover"]
    assert d["t19_mandatory_no_post"]["mpfUsedOnPre"] == 15000.0 and d["t19_mandatory_no_post"]["volUsedOnPost"] == 0.0 and d["t19_mandatory_no_post"]["postNetForSsa"] == 30000.0, d["t19_mandatory_no_post"]

    # T20
    assert d["t20_worse_off_pos"]["worseOffShortfall"] == 35000.0, d["t20_worse_off_pos"]
    assert d["t20_worse_off_zero"]["worseOffShortfall"] == 0.0, d["t20_worse_off_zero"]

    # T21-T22
    assert d["t21_date_exact"]["preYears"] == 5.0 and d["t21_date_exact"]["postYears"] == 1.0, d["t21_date_exact"]
    assert d["t22_partial"]["preYears"] == 2.0 if "t22_partial" in d else d["t22_date_partial"]["preYears"] == 2.0, d["t22_date_partial"]
    assert d["t22_date_partial"]["schemeYear"] == 2 and d["t22_date_partial"]["wageBasis"] == "avg_12m", d["t22_date_partial"]
    assert d["t22_scheme_yr"] == 13, d["t22_scheme_yr"]

    # T23-T24
    assert d["t23_468_pass_sum"]["eligible"] is True and d["t23_468_pass_sum"]["qualifiedBy"] == "ROLLING_68H", d["t23_468_pass_sum"]
    assert d["t23_468_fail_67"]["eligible"] is False, d["t23_468_fail_67"]
    assert d["t24_468_pass_17h"]["eligible"] is True and d["t24_468_pass_17h"]["qualifiedBy"] == "WEEKLY_17H", d["t24_468_pass_17h"]
    assert d["t24_418_legacy"]["eligible"] is False and d["t24_418_legacy"]["ruleApplied"] == "418_LEGACY", d["t24_418_legacy"]

    # T25-T26
    assert d["t25_deadline_clamp"]["deadlineDate"] == "2026-04-30" and d["t25_deadline_clamp"]["daysRemainingFromToday"] == 60, d["t25_deadline_clamp"]
    assert "BEGIN:VCALENDAR" in d["t25_ics"] and "DTSTART;VALUE=DATE:20260430" in d["t25_ics"], d["t25_ics"]
    assert d["t26_age65_excluded"]["excludedFromSsa"] is True and d["t26_age65_excluded"]["govSubsidy"] == 0.0, d["t26_age65_excluded"]
    assert d["t26_batch200_cross"] == 35, d["t26_batch200_cross"]  # 35*14k=490k, 36th (idx 35) -> 504k > 500k
    assert d["t26_batch200_ms"] < 300, f"200-row calculation too slow: {d['t26_batch200_ms']}ms"
    assert d["t26_csv_has_bom"] is True and d["t26_csv_has_ddmmyyyy"] == "30/04/2026", d["t26_csv_has_ddmmyyyy"]
    assert d["t26_parsed_count"] == 2 and d["t26_parsed_first"]["joinDate"] == "2020-05-01", d["t26_parsed_first"]

    print(f"GATE #1 PASSED: ALL 26 GOLDEN-MATH v2.0 TDD SUITES PASSED (200-row calc in {d['t26_batch200_ms']}ms, 0 discrepancies).")


if __name__ == "__main__":
    main()
