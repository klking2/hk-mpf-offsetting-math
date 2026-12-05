export const HK_TRANSITION_DATE = "2025-05-01";
export const HK_RULE_468_DATE = "2026-01-18";
export const HK_WAGE_CAP = 22500.0;
export const HK_TOTAL_CAP = 390000.0;
export const HK_SSA_THRESHOLD = 500000.0;

export interface SsaTier {
  year: number;
  periodLabel: string;
  inRatio: number;
  cap: number | null;
  outRatio: number;
  labelZh: string;
  labelEn: string;
}

/**
 * Complete 25-Year Dual-Track SSA Schedule (Years 1-25, plus Year 26+ post-scheme).
 * Verified against HK Labour Department offsettingsubsidy.gov.hk (2026-12-06):
 * - Years 1-9 within $500k: employer cap ($3k / $25k / $50k) applies (min of ratio or cap).
 * - Years 10-25 within $500k: no cap, progressive employer ratio up to 95%.
 * - Above $500k: no cap, lower subsidy (higher employer ratio in Y10-12: 85%/90%/95%),
 *   and drops to 0% subsidy (100% employer) from Year 13 (2037-05-01) onward.
 */
export const SSA_SCHEDULE: Record<number, SsaTier> = {};

function buildSsaSchedule(): void {
  const defs: Array<[number, number, number, number | null, number]> = [
    [1, 3, 0.50, 3000, 0.50],
    [4, 4, 0.55, 25000, 0.55],
    [5, 5, 0.60, 25000, 0.60],
    [6, 6, 0.65, 25000, 0.65],
    [7, 7, 0.70, 50000, 0.70],
    [8, 8, 0.75, 50000, 0.75],
    [9, 9, 0.80, 50000, 0.80],
    [10, 10, 0.80, null, 0.85],
    [11, 11, 0.80, null, 0.90],
    [12, 12, 0.85, null, 0.95],
    [13, 13, 0.85, null, 1.00],
    [14, 19, 0.90, null, 1.00],
    [20, 25, 0.95, null, 1.00],
    [26, 26, 1.00, null, 1.00]
  ];

  for (const [startYr, endYr, inRatio, cap, outRatio] of defs) {
    for (let y = startYr; y <= endYr; y++) {
      const startCal = 2024 + y;
      const endCal = startCal + 1;
      const periodLabel = y >= 26 ? "2050/05+" : `${startCal}/05–${endCal}/04`;
      const capTextZh = cap !== null ? `封頂 HK$${cap.toLocaleString("en-US")}` : "無封頂";
      const capTextEn = cap !== null ? `Cap HK$${cap.toLocaleString("en-US")}` : "No cap";
      const outNoteZh = outRatio >= 1 ? "界線外 100%（無資助）" : `界線外 ${Math.round(outRatio * 100)}%`;
      const outNoteEn = outRatio >= 1 ? "Above $500k: 100% (0% subsidy)" : `Above $500k: ${Math.round(outRatio * 100)}%`;

      SSA_SCHEDULE[y] = {
        year: y,
        periodLabel,
        inRatio,
        cap,
        outRatio,
        labelZh:
          y >= 26
            ? `第 26 年起（${periodLabel}）：資助完結，僱主 100%`
            : `第 ${y} 年（${periodLabel}）：界線內 ${Math.round(inRatio * 100)}%（${capTextZh}）｜${outNoteZh}`,
        labelEn:
          y >= 26
            ? `Year 26+ (${periodLabel}): Scheme ended, 100% Employer`
            : `Year ${y} (${periodLabel}): <=$500k ${Math.round(inRatio * 100)}% (${capTextEn}) | ${outNoteEn}`
      };
    }
  }
}

buildSsaSchedule();

export function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function getSsaTier(schemeYear: number): SsaTier {
  const y = Math.max(1, Math.floor(Number(schemeYear) || 1));
  return y >= 26 ? SSA_SCHEDULE[26] : (SSA_SCHEDULE[y] || SSA_SCHEDULE[1]);
}

function parseIsoUtc(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "").trim());
  if (!m) {
    throw new Error(`Invalid ISO date (expected YYYY-MM-DD): ${iso}`);
  }
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (
    dt.getUTCFullYear() !== Number(m[1]) ||
    dt.getUTCMonth() !== Number(m[2]) - 1 ||
    dt.getUTCDate() !== Number(m[3])
  ) {
    throw new Error(`Non-existent calendar date: ${iso}`);
  }
  return dt;
}

function formatIsoUtc(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatHkDateDDMMYYYY(iso: string): string {
  const dt = parseIsoUtc(iso);
  const d = String(dt.getUTCDate()).padStart(2, "0");
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const y = dt.getUTCFullYear();
  return `${d}/${m}/${y}`;
}

/**
 * Determine SSA Scheme Year (1..26+) from termination date.
 * Year 1: 2025-05-01 to 2026-04-30; each year rolls over on May 1.
 */
export function getSchemeYearFromDate(terminationDateISO: string): number {
  const dt = parseIsoUtc(terminationDateISO);
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth() + 1;
  const effectiveYear = m >= 5 ? y - 2024 : y - 2025;
  return Math.max(1, Math.min(26, effectiveYear));
}

function addExactYearsUtc(dt: Date, years: number): Date {
  const targetY = dt.getUTCFullYear() + years;
  const m = dt.getUTCMonth();
  const d = dt.getUTCDate();
  const candidate = new Date(Date.UTC(targetY, m, d));
  if (candidate.getUTCMonth() !== m) {
    return new Date(Date.UTC(targetY, m + 1, 0));
  }
  return candidate;
}

/**
 * Compute statutory service years between start (inclusive) and end (exclusive of next day,
 * i.e. termination date inclusive means [start, end + 1 day) for full anniversary check).
 * Standard HK EO pro-rata: complete service years + remaining days / 365.
 */
function calcSpanYearsAndDays(startDt: Date, endDtExclusive: Date): { years: number; days: number } {
  if (endDtExclusive.getTime() <= startDt.getTime()) {
    return { years: 0, days: 0 };
  }
  const totalDays = Math.round((endDtExclusive.getTime() - startDt.getTime()) / 86400000);
  let completeYears = endDtExclusive.getUTCFullYear() - startDt.getUTCFullYear();
  let anniv = addExactYearsUtc(startDt, completeYears);
  if (anniv.getTime() > endDtExclusive.getTime()) {
    completeYears -= 1;
    anniv = addExactYearsUtc(startDt, completeYears);
  }
  const remDays = Math.round((endDtExclusive.getTime() - anniv.getTime()) / 86400000);
  const fractional = completeYears + remDays / 365;
  return { years: round2(fractional * 100) / 100, days: totalDays };
}

export interface ServiceSplitResult {
  preYears: number;
  postYears: number;
  totalYears: number;
  preDays: number;
  postDays: number;
}

/**
 * Split service period at 2025-05-01 transition date.
 * Joining 2020-05-01 and terminating 2026-04-30 (inclusive of 2026-04-30 -> endExclusive 2026-05-01)
 * yields exactly 5.00 pre-transition years and 1.00 post-transition year.
 */
export function splitServiceYearsByDate(joinDateISO: string, terminationDateISO: string): ServiceSplitResult {
  const joinDt = parseIsoUtc(joinDateISO);
  const termDt = parseIsoUtc(terminationDateISO);
  const termExclusive = new Date(termDt.getTime() + 86400000);
  const transDt = parseIsoUtc(HK_TRANSITION_DATE);

  if (termExclusive.getTime() <= joinDt.getTime()) {
    return { preYears: 0, postYears: 0, totalYears: 0, preDays: 0, postDays: 0 };
  }

  let preSpan = { years: 0, days: 0 };
  let postSpan = { years: 0, days: 0 };

  if (joinDt.getTime() < transDt.getTime()) {
    const preEnd = termExclusive.getTime() < transDt.getTime() ? termExclusive : transDt;
    preSpan = calcSpanYearsAndDays(joinDt, preEnd);
  }
  if (termExclusive.getTime() > transDt.getTime()) {
    const postStart = joinDt.getTime() > transDt.getTime() ? joinDt : transDt;
    postSpan = calcSpanYearsAndDays(postStart, termExclusive);
  }

  const preYears = Number(preSpan.years.toFixed(6));
  const postYears = Number(postSpan.years.toFixed(6));
  return {
    preYears,
    postYears,
    totalYears: Number((preYears + postYears).toFixed(6)),
    preDays: preSpan.days,
    postDays: postSpan.days
  };
}

export interface SsaShareResult {
  employerPay: number;
  govSubsidy: number;
  crossedThreshold: boolean;
  withinAmount: number;
  aboveAmount: number;
  schemeYear: number;
}

/**
 * Calculate HK SSA Employer vs Government share on post-transition net SP/LSP (L).
 * Properly enforces separate within-$500k (inRatio + optional cap) and above-$500k (outRatio, no cap) rules,
 * including pro-rata splitting when a single case straddles HK$500,000.
 */
export function calcHkSsaShare(
  postNetLsp: number,
  cumulativeBefore = 0,
  schemeYear = 1,
  excludedFromSsa = false
): SsaShareResult {
  const L = Math.max(0, Number(postNetLsp) || 0);
  const cum = Math.max(0, Number(cumulativeBefore) || 0);
  const tier = getSsaTier(schemeYear);

  if (L <= 0) {
    return {
      employerPay: 0,
      govSubsidy: 0,
      crossedThreshold: cum >= HK_SSA_THRESHOLD,
      withinAmount: 0,
      aboveAmount: 0,
      schemeYear: tier.year
    };
  }

  if (excludedFromSsa) {
    return {
      employerPay: round2(L),
      govSubsidy: 0,
      crossedThreshold: cum >= HK_SSA_THRESHOLD,
      withinAmount: 0,
      aboveAmount: 0,
      schemeYear: tier.year
    };
  }

  const remQuota = Math.max(0, HK_SSA_THRESHOLD - cum);
  let emp = 0;
  let crossed = false;
  let withinAmount = 0;
  let aboveAmount = 0;

  if (L <= remQuota) {
    withinAmount = L;
    emp = tier.cap !== null ? Math.min(L * tier.inRatio, tier.cap) : L * tier.inRatio;
  } else if (remQuota === 0) {
    crossed = true;
    aboveAmount = L;
    emp = L * tier.outRatio;
  } else {
    crossed = true;
    withinAmount = remQuota;
    aboveAmount = L - remQuota;
    const withinFraction = remQuota / L;
    const empWithin =
      tier.cap !== null
        ? Math.min(remQuota * tier.inRatio, tier.cap * withinFraction)
        : remQuota * tier.inRatio;
    const empAbove = aboveAmount * tier.outRatio;
    emp = empWithin + empAbove;
  }

  emp = round2(emp);
  const gov = round2(Math.max(0, L - emp));
  return {
    employerPay: emp,
    govSubsidy: gov,
    crossedThreshold: crossed,
    withinAmount: round2(withinAmount),
    aboveAmount: round2(aboveAmount),
    schemeYear: tier.year
  };
}

export interface HkEmployeeInput {
  name?: string;
  joinDate?: string;
  terminationDate?: string;
  preYears?: number;
  postYears?: number;
  preWage: number;
  postWage: number;
  wageBasis?: "last_month" | "avg_12m";
  mpfMandatory: number;
  mpfVoluntary?: number;
  cumulativeBefore?: number;
  schemeYear?: number;
  ageAtTransitionOrJoin?: number;
  domesticHelper?: boolean;
  familyMemberLivingTogether?: boolean;
  under18EntirePeriod?: boolean;
}

export interface HkEmployeeResult {
  preYears: number;
  postYears: number;
  schemeYear: number;
  wageBasis: "last_month" | "avg_12m";
  cappedPreWage: number;
  cappedPostWage: number;
  rawPre: number;
  rawPost: number;
  totalEntitlement: number;
  mpfUsedOnPre: number;
  volUsedOnPost: number;
  preEmployerCash: number;
  postNetForSsa: number;
  postEmployerCash: number;
  govSubsidy: number;
  totalEmployerCash: number;
  crossedThreshold: boolean;
  excludedFromSsa: boolean;
  exclusionReasons: string[];
  newEmployeeTotalPocket: number;
  legacyEmployeeTotalPocket: number;
  worseOffShortfall: number;
}

export function calcHkEmployeeCase(input: HkEmployeeInput): HkEmployeeResult {
  let preYears = Math.max(0, Number(input.preYears) || 0);
  let postYears = Math.max(0, Number(input.postYears) || 0);
  let schemeYear = input.schemeYear ? Math.max(1, Math.floor(input.schemeYear)) : 1;

  if (input.joinDate && input.terminationDate) {
    const split = splitServiceYearsByDate(input.joinDate, input.terminationDate);
    preYears = split.preYears;
    postYears = split.postYears;
    if (!input.schemeYear) {
      schemeYear = getSchemeYearFromDate(input.terminationDate);
    }
  }

  const wageBasis = input.wageBasis === "avg_12m" ? "avg_12m" : "last_month";
  const cappedPreWage = Math.min(HK_WAGE_CAP, Math.max(0, Number(input.preWage) || 0));
  const cappedPostWage = Math.min(HK_WAGE_CAP, Math.max(0, Number(input.postWage) || 0));
  const mpfMandatory = Math.max(0, Number(input.mpfMandatory) || 0);
  const mpfVoluntary = Math.max(0, Number(input.mpfVoluntary) || 0);
  const cumulativeBefore = Math.max(0, Number(input.cumulativeBefore) || 0);

  let rawPre = round2(((cappedPreWage * 2) / 3) * preYears);
  let rawPost = round2(((cappedPostWage * 2) / 3) * postYears);

  // Statutory HK$390,000 cap trims post-transition portion first
  if (rawPre >= HK_TOTAL_CAP) {
    rawPre = HK_TOTAL_CAP;
    rawPost = 0;
  } else if (rawPre + rawPost > HK_TOTAL_CAP) {
    rawPost = round2(HK_TOTAL_CAP - rawPre);
  }
  const totalEntitlement = round2(rawPre + rawPost);

  // Pre-transition portion can be offset by employer mandatory + voluntary MPF
  const mpfUsedOnPre = round2(Math.min(rawPre, mpfMandatory + mpfVoluntary));
  const remVoluntary = round2(Math.max(0, mpfVoluntary - Math.max(0, rawPre - mpfMandatory)));
  const preEmployerCash = round2(rawPre - mpfUsedOnPre);

  // Post-transition portion CANNOT be offset by mandatory MPF; only remaining voluntary MPF can offset
  const volUsedOnPost = round2(Math.min(rawPost, remVoluntary));
  const postNetForSsa = round2(rawPost - volUsedOnPost);

  const exclusionReasons: string[] = [];
  if (input.ageAtTransitionOrJoin !== undefined && input.ageAtTransitionOrJoin >= 65) {
    exclusionReasons.push("AGE_65_OR_ABOVE");
  }
  if (input.domesticHelper) {
    exclusionReasons.push("DOMESTIC_HELPER");
  }
  if (input.familyMemberLivingTogether) {
    exclusionReasons.push("CO_RESIDING_FAMILY");
  }
  if (input.under18EntirePeriod) {
    exclusionReasons.push("UNDER_18_ENTIRE_PERIOD");
  }
  const excludedFromSsa = exclusionReasons.length > 0;

  const ssa = calcHkSsaShare(postNetForSsa, cumulativeBefore, schemeYear, excludedFromSsa);
  const totalEmployerCash = round2(preEmployerCash + ssa.employerPay);

  // Legacy single-formula comparison for Worse-off check
  const legacyTotalLsp = round2(Math.min(HK_TOTAL_CAP, ((cappedPostWage * 2) / 3) * (preYears + postYears)));
  const legacyOffset = round2(Math.min(legacyTotalLsp, mpfMandatory + mpfVoluntary));
  const legacyCashFromEmployer = round2(legacyTotalLsp - legacyOffset);
  const legacyEmployeeTotalPocket = round2(mpfMandatory + mpfVoluntary + legacyCashFromEmployer);

  const newEmployeeTotalPocket = round2(mpfMandatory + mpfVoluntary + preEmployerCash + postNetForSsa);
  const worseOffShortfall = round2(Math.max(0, legacyEmployeeTotalPocket - newEmployeeTotalPocket));

  return {
    preYears,
    postYears,
    schemeYear: ssa.schemeYear,
    wageBasis,
    cappedPreWage,
    cappedPostWage,
    rawPre,
    rawPost,
    totalEntitlement,
    mpfUsedOnPre,
    volUsedOnPost,
    preEmployerCash,
    postNetForSsa,
    postEmployerCash: ssa.employerPay,
    govSubsidy: ssa.govSubsidy,
    totalEmployerCash,
    crossedThreshold: ssa.crossedThreshold,
    excludedFromSsa,
    exclusionReasons,
    newEmployeeTotalPocket,
    legacyEmployeeTotalPocket,
    worseOffShortfall
  };
}

export interface HkRosterRowResult extends HkEmployeeResult {
  name?: string;
  joinDate?: string;
  terminationDate?: string;
  preWage: number;
  postWage: number;
  mpfMandatory: number;
  mpfVoluntary?: number;
  cumulativeBefore?: number;
  cumulativeAfter: number;
}

export interface HkCompanyRosterResult {
  rows: HkRosterRowResult[];
  schemeYear: number;
  cumulativePostLsp: number;
  sumRawEntitlement: number;
  sumMpfOffset: number;
  sumGovSubsidy: number;
  sumEmployerCash: number;
  smeFrsUndiscountedGross: number;
  smeFrsEstimatedNetAfterSsa: number;
  thresholdCrossedAtIndex: number;
}

export function calcHkCompanyRoster(employees: HkEmployeeInput[], schemeYear = 1): HkCompanyRosterResult {
  let cumulativePostLsp = 0;
  let sumRawEntitlement = 0;
  let sumMpfOffset = 0;
  let sumGovSubsidy = 0;
  let sumEmployerCash = 0;
  let thresholdCrossedAtIndex = -1;
  const resolvedYear = Math.max(1, Math.floor(Number(schemeYear) || 1));

  const rows: HkRosterRowResult[] = employees.map((emp, idx) => {
    const res = calcHkEmployeeCase({
      ...emp,
      cumulativeBefore: cumulativePostLsp,
      schemeYear: emp.schemeYear || resolvedYear
    });
    const prevCum = cumulativePostLsp;
    if (!res.excludedFromSsa) {
      cumulativePostLsp = round2(cumulativePostLsp + res.postNetForSsa);
      if (thresholdCrossedAtIndex === -1 && prevCum < HK_SSA_THRESHOLD && cumulativePostLsp > HK_SSA_THRESHOLD) {
        thresholdCrossedAtIndex = idx;
      }
    }
    sumRawEntitlement = round2(sumRawEntitlement + res.totalEntitlement);
    sumMpfOffset = round2(sumMpfOffset + res.mpfUsedOnPre + res.volUsedOnPost);
    sumGovSubsidy = round2(sumGovSubsidy + res.govSubsidy);
    sumEmployerCash = round2(sumEmployerCash + res.totalEmployerCash);
    return {
      ...emp,
      ...res,
      cumulativeAfter: cumulativePostLsp
    };
  });

  return {
    rows,
    schemeYear: resolvedYear,
    cumulativePostLsp,
    sumRawEntitlement,
    sumMpfOffset,
    sumGovSubsidy,
    sumEmployerCash,
    smeFrsUndiscountedGross: round2(sumRawEntitlement - sumMpfOffset),
    smeFrsEstimatedNetAfterSsa: sumEmployerCash,
    thresholdCrossedAtIndex
  };
}

export interface Rule468Result {
  eligible: boolean;
  ruleApplied: "468" | "418_LEGACY";
  total4WeekHours: number;
  minWeeklyHours: number;
  qualifiedBy: "WEEKLY_17H" | "ROLLING_68H" | "LEGACY_18H" | "NOT_MET";
}

/**
 * 468 Continuous Contract Screener (effective 2026-01-18, non-retrospective).
 * On/after 2026-01-18: eligible if every week >= 17h OR 4-week rolling sum >= 68h.
 * Before 2026-01-18: legacy 418 applies (every week >= 18h).
 */
export function checkRule468(
  weeklyHours: [number, number, number, number],
  effectiveDateISO = "2026-02-01"
): Rule468Result {
  const hrs = weeklyHours.map((h) => Math.max(0, Number(h) || 0));
  const total4WeekHours = round2(hrs.reduce((a, b) => a + b, 0));
  const minWeeklyHours = Math.min(...hrs);
  const dt = parseIsoUtc(effectiveDateISO);
  const rule468Start = parseIsoUtc(HK_RULE_468_DATE);

  if (dt.getTime() < rule468Start.getTime()) {
    const eligible = minWeeklyHours >= 18;
    return {
      eligible,
      ruleApplied: "418_LEGACY",
      total4WeekHours,
      minWeeklyHours,
      qualifiedBy: eligible ? "LEGACY_18H" : "NOT_MET"
    };
  }

  if (minWeeklyHours >= 17) {
    return {
      eligible: true,
      ruleApplied: "468",
      total4WeekHours,
      minWeeklyHours,
      qualifiedBy: "WEEKLY_17H"
    };
  }
  if (total4WeekHours >= 68) {
    return {
      eligible: true,
      ruleApplied: "468",
      total4WeekHours,
      minWeeklyHours,
      qualifiedBy: "ROLLING_68H"
    };
  }

  return {
    eligible: false,
    ruleApplied: "468",
    total4WeekHours,
    minWeeklyHours,
    qualifiedBy: "NOT_MET"
  };
}

export interface DeadlineResult {
  paymentDate: string;
  deadlineDate: string;
  deadlineDDMMYYYY: string;
  daysRemainingFromToday?: number;
}

/**
 * Calculate 3-calendar-month TransitionEase SSA application deadline with month-end clamping
 * (e.g. 2026-01-31 + 3 months -> 2026-04-30).
 */
export function calcTransitionEaseDeadline(paymentDateISO: string, referenceTodayISO?: string): DeadlineResult {
  const payDt = parseIsoUtc(paymentDateISO);
  const y = payDt.getUTCFullYear();
  const m = payDt.getUTCMonth();
  const d = payDt.getUTCDate();

  const targetMonthIndex = m + 3;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const targetMonth = targetMonthIndex % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);
  const deadlineDt = new Date(Date.UTC(targetYear, targetMonth, clampedDay));
  const deadlineDate = formatIsoUtc(deadlineDt);

  const out: DeadlineResult = {
    paymentDate: formatIsoUtc(payDt),
    deadlineDate,
    deadlineDDMMYYYY: formatHkDateDDMMYYYY(deadlineDate)
  };

  if (referenceTodayISO) {
    const todayDt = parseIsoUtc(referenceTodayISO);
    out.daysRemainingFromToday = Math.round((deadlineDt.getTime() - todayDt.getTime()) / 86400000);
  }
  return out;
}

/**
 * Generate RFC-5545 .ics calendar reminder for the 3-month TransitionEase deadline.
 */
export function generateDeadlineIcs(
  paymentDateISO: string,
  employeeRef = "Employee",
  amountHkd = 0
): string {
  const res = calcTransitionEaseDeadline(paymentDateISO);
  const compactDeadline = res.deadlineDate.replace(/-/g, "");
  const nextDt = new Date(parseIsoUtc(res.deadlineDate).getTime() + 86400000);
  const compactNext = formatIsoUtc(nextDt).replace(/-/g, "");
  const cleanRef = String(employeeRef || "Employee").replace(/[\r\n,;]/g, " ");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HK MPF Offset Studio//TransitionEase Deadline//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:ssa-deadline-${compactDeadline}-${cleanRef.replace(/\s+/g, "-")}@hklspcalc`,
    `DTSTAMP:${compactDeadline}T010000Z`,
    `DTSTART;VALUE=DATE:${compactDeadline}`,
    `DTEND;VALUE=DATE:${compactNext}`,
    `SUMMARY:[SSA 3個月死線] 援沖易資助申請最後限期 - ${cleanRef}`,
    `DESCRIPTION:支付遣散費/長服金日期: ${res.paymentDate} | 轉制後金額: HK$${round2(amountHkd)} | 須於 3 個月限期內於 offsettingsubsidy.gov.hk 遞交申請。`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:TransitionEase SSA 3-Month Deadline Reminder (7 days before)",
    "TRIGGER:-P7D",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");
}

export * from "./csv-parser";
