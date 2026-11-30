/** Time window a report is executed over. `flags` selects Wialon's interval semantics. */
export interface WialonReportInterval {
  from: number;
  to: number;
  flags: number;
}

/**
 * Arguments for `report/exec_report`.
 *
 * `reportTemplateId` is 0 when the template travels with the request as `reportTemplate` — an
 * ad-hoc report Wialon never stored. `reportObjectIdList` runs one template over several units.
 */
export interface WialonExecReportParams {
  reportResourceId: number;
  reportTemplateId: number;
  reportObjectId: number;
  reportObjectSecId?: number;
  reportObjectIdList?: number[];
  interval: WialonReportInterval;
  reportTemplate?: object;
}

/** One table in an executed report: its shape and totals, but not its rows. */
export interface WialonReportTable {
  name: string;
  label: string;
  flags: number;
  rows: number;
  level: number;
  columns: number;
  header: string[];
  total: string[];
}

export interface WialonReportResult {
  msgsRendered: number;
  stats: Array<[string, string]>;
  tables: WialonReportTable[];
  attachments: unknown[];
}

export interface WialonExecReportResponse {
  reportResult: WialonReportResult;
  reportLayer?: unknown;
  layerCount?: number;
}

/**
 * One rendered row. `c` holds the cells: a plain string, or an object whose `t` is the text and
 * whose `x`/`y` carry the coordinates Wialon attaches to a location cell.
 */
export interface WialonReportRow {
  n: number;
  t1: number;
  t2: number;
  d: number;
  c: Array<string | { t: string; v: number; y?: number; x?: number }>;
}

/** A table template from `report/get_report_tables` — what a report can be built out of. */
export interface WialonReportTableDef {
  id: number;
  n: string;
  l: string;
  t: string;
  ct: string;
  col: Array<{ n: string; l: string; t: string; f: number }>;
}

/** Progress of a report still being rendered. `status` is Wialon's own enum. */
export interface WialonReportStatus {
  status: number;
  progress?: number;
}

/**
 * The formats `report/export_result` renders. The wire values are Wialon's
 * own: 1 HTML, 2 PDF, 4 XLS, 8 XLSX, 16 XML, 32 CSV.
 */
export const WIALON_EXPORT_FORMATS = {
  html: 2 ** 0,
  pdf: 2 ** 1,
  xls: 2 ** 2,
  xlsx: 2 ** 3,
  xml: 2 ** 4,
  csv: 2 ** 5,
} as const;

export type WialonExportFormat = keyof typeof WIALON_EXPORT_FORMATS;

export interface WialonExportResultParams {
  format: WialonExportFormat;
  /** Without an extension — Wialon appends the format's own. */
  fileName?: string;
  /** PDF only. */
  pageOrientation?: "portrait" | "landscape";
  /** PDF only. */
  pageSize?: "a4" | "a3";
  /** Draw the report's map into a PDF or HTML export. */
  attachMap?: boolean;
}
