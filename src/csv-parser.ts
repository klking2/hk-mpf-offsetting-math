import {
  formatHkDateDDMMYYYY,
  type HkCompanyRosterResult,
  type HkEmployeeInput
} from "./index";

/**
 * Zero-dependency RFC-4180 CSV parser supporting UTF-8 BOM, quoted fields,
 * and flexible Chinese/English HR roster headers.
 */
export function parseCsvMatrix(rawText: string): string[][] {
  const clean = String(rawText || "").replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== "")) {
      rows.push(row);
    }
  }
  return rows;
}

function normalizeHeader(h: string): string {
  return String(h || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_\-()（）]+/g, "");
}

function numVal(v: string | undefined, fallback = 0): number {
  if (!v) return fallback;
  const cleaned = v.replace(/[HK$,\s]/gi, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

export function parseRosterCsv(rawCsv: string): HkEmployeeInput[] {
  const matrix = parseCsvMatrix(rawCsv);
  if (matrix.length === 0) return [];

  const firstRowNorm = matrix[0].map(normalizeHeader);
  const looksLikeHeader = firstRowNorm.some(
    (h) =>
      h.includes("name") ||
      h.includes("姓名") ||
      h.includes("員工") ||
      h.includes("wage") ||
      h.includes("月薪") ||
      h.includes("preyears") ||
      h.includes("joindate") ||
      h.includes("入職")
  );

  const dataRows = looksLikeHeader ? matrix.slice(1) : matrix;
  const colIdx = {
    name: 0,
    joinDate: -1,
    terminationDate: -1,
    preYears: 1,
    postYears: 2,
    preWage: 3,
    postWage: 4,
    mpfMandatory: 5,
    mpfVoluntary: 6
  };

  if (looksLikeHeader) {
    firstRowNorm.forEach((h, i) => {
      if (h.includes("name") || h.includes("姓名") || h.includes("員工")) colIdx.name = i;
      else if (h.includes("joindate") || h.includes("入職")) colIdx.joinDate = i;
      else if (h.includes("termdate") || h.includes("termination") || h.includes("離職")) colIdx.terminationDate = i;
      else if (h.includes("preyears") || h.includes("轉制前年資")) colIdx.preYears = i;
      else if (h.includes("postyears") || h.includes("轉制後年資")) colIdx.postYears = i;
      else if (h.includes("prewage") || h.includes("轉制前月薪")) colIdx.preWage = i;
      else if (h.includes("postwage") || h.includes("最後月薪") || h.includes("轉制後月薪") || h.includes("wage")) colIdx.postWage = i;
      else if (h.includes("mandatory") || h.includes("強制")) colIdx.mpfMandatory = i;
      else if (h.includes("voluntary") || h.includes("自願")) colIdx.mpfVoluntary = i;
    });
  }

  return dataRows.map((cols, idx) => {
    const joinDate = colIdx.joinDate >= 0 ? cols[colIdx.joinDate] : undefined;
    const terminationDate = colIdx.terminationDate >= 0 ? cols[colIdx.terminationDate] : undefined;
    const postWage = numVal(cols[colIdx.postWage], 20000);
    const preWage = colIdx.preWage >= 0 && cols[colIdx.preWage] ? numVal(cols[colIdx.preWage], postWage) : postWage;

    return {
      name: cols[colIdx.name] || `員工 #${idx + 1}`,
      joinDate: joinDate && /^\d{4}-\d{2}-\d{2}$/.test(joinDate) ? joinDate : undefined,
      terminationDate: terminationDate && /^\d{4}-\d{2}-\d{2}$/.test(terminationDate) ? terminationDate : undefined,
      preYears: numVal(cols[colIdx.preYears], 0),
      postYears: numVal(cols[colIdx.postYears], 0),
      preWage,
      postWage,
      mpfMandatory: numVal(cols[colIdx.mpfMandatory], 0),
      mpfVoluntary: colIdx.mpfVoluntary >= 0 ? numVal(cols[colIdx.mpfVoluntary], 0) : 0
    };
  });
}

function escapeCsvField(val: string | number): string {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Export TransitionEase-aligned verification CSV with UTF-8 BOM (\uFEFF)
 * and DD/MM/YYYY date columns for error-free Hong Kong Excel opening.
 */
export function exportTransitionEaseChecklistCsv(roster: HkCompanyRosterResult): string {
  const headers = [
    "員工編號/姓名 (Employee)",
    "入職日期 (DD/MM/YYYY)",
    "終止日期 (DD/MM/YYYY)",
    "轉制前年資 (Pre Years)",
    "轉制後年資 (Post Years)",
    "法定受限月薪 (Capped Post Wage HK$)",
    "轉制前SP/LSP (Pre HK$)",
    "轉制後SP/LSP (Post HK$)",
    "僱主MPF對沖總額 (MPF Offset HK$)",
    "轉制後淨額L (Post Net HK$)",
    "僱主實付現金 (Employer Cash HK$)",
    "政府SSA資助額 (Gov SSA Subsidy HK$)",
    "累計年度淨額 (Cumulative Post Net HK$)",
    "跨50萬門檻標記 (Threshold Alert)"
  ];

  const lines = [headers.map(escapeCsvField).join(",")];
  roster.rows.forEach((r, idx) => {
    const joinFmt = r.joinDate ? formatHkDateDDMMYYYY(r.joinDate) : "手動年資";
    const termFmt = r.terminationDate ? formatHkDateDDMMYYYY(r.terminationDate) : "手動年資";
    const alertFlag =
      idx === roster.thresholdCrossedAtIndex
        ? "CROSSES_500K_THRESHOLD"
        : r.crossedThreshold
          ? "ABOVE_500K"
          : "WITHIN_500K";

    lines.push(
      [
        r.name || `員工 #${idx + 1}`,
        joinFmt,
        termFmt,
        r.preYears.toFixed(2),
        r.postYears.toFixed(2),
        r.cappedPostWage.toFixed(2),
        r.rawPre.toFixed(2),
        r.rawPost.toFixed(2),
        (r.mpfUsedOnPre + r.volUsedOnPost).toFixed(2),
        r.postNetForSsa.toFixed(2),
        r.totalEmployerCash.toFixed(2),
        r.govSubsidy.toFixed(2),
        r.cumulativeAfter.toFixed(2),
        alertFlag
      ]
        .map(escapeCsvField)
        .join(",")
    );
  });

  return "\uFEFF" + lines.join("\r\n");
}
