import { WialonService } from "../core/WialonService";
import type { WialonFileResponse } from "../types/common";
import { WIALON_EXPORT_FORMATS } from "../types/reports";
import type {
  WialonExportFormat,
  WialonExportResultParams,
  WialonExecReportParams,
  WialonExecReportResponse,
  WialonReportRow,
  WialonReportStatus,
  WialonReportTableDef,
} from "../types/reports";

export class ReportsService extends WialonService {
  /**
   * Executes a report with `report/exec_report`.
   *
   * Payload: resource, template and object ids plus the interval; `reportTemplate` for a template
   * that is not stored in the account.
   * Returns: the report's tables, their headers and totals — the rows come from
   * {@link ReportsService.getResultRows}.
   *
   * Wialon keeps one report result per session, so run {@link ReportsService.cleanupResult}
   * before executing another one or the rows read back belong to the previous report.
   *
   * @example
   * const result = await sdk.reports.execReport({
   *   reportResourceId: 700,
   *   reportTemplateId: 12,
   *   reportObjectId: 12345,
   *   interval: { from: timeFrom, to: timeTo, flags: 0 },
   * });
   */
  execReport(
    params: WialonExecReportParams
  ): Promise<WialonExecReportResponse> {
    return this.call<WialonExecReportResponse>("report/exec_report", {
      reportObjectSecId: 0,
      ...params,
    });
  }

  /**
   * Drops the report result the session is holding (`report/cleanup_result`).
   *
   * @example
   * await sdk.reports.cleanupResult();
   */
  async cleanupResult(): Promise<void> {
    await this.call("report/cleanup_result", {});
  }

  /**
   * Reads a page of rows out of an executed report (`report/get_result_rows`).
   *
   * Payload: the table's index in `reportResult.tables`, and a half-open row range.
   * Returns: the rows, each with its cells in `c`.
   *
   * @example
   * const rows = await sdk.reports.getResultRows(0, 0, 200);
   */
  getResultRows(
    tableIndex: number,
    indexFrom: number,
    indexTo: number
  ): Promise<WialonReportRow[]> {
    return this.call<WialonReportRow[]>("report/get_result_rows", {
      tableIndex,
      indexFrom,
      indexTo,
    });
  }

  /**
   * Lists the table templates a report can be built from (`report/get_report_tables`).
   *
   * Returns: every table Wialon offers — around 150 of them, each with its full column list.
   *
   * @example
   * const tables = await sdk.reports.getReportTables();
   */
  getReportTables(): Promise<WialonReportTableDef[]> {
    return this.call<WialonReportTableDef[]>("report/get_report_tables", {});
  }

  /**
   * Progress of a report still rendering (`report/get_report_status`).
   *
   * @example
   * const { status } = await sdk.reports.getReportStatus();
   */
  getReportStatus(): Promise<WialonReportStatus> {
    return this.call<WialonReportStatus>("report/get_report_status", {});
  }

  /**
   * Picks up the result of a report that finished rendering asynchronously
   * (`report/apply_report_result`).
   *
   * @example
   * const result = await sdk.reports.applyReportResult();
   */
  applyReportResult(): Promise<WialonExecReportResponse> {
    return this.call<WialonExecReportResponse>(
      "report/apply_report_result",
      {}
    );
  }

  /**
   * Renders the report the session is holding into a file
   * (`report/export_result`) — the same PDF, XLSX or CSV the account's own
   * interface produces from its Export button.
   *
   * It reads the result of the last {@link ReportsService.execReport}, and
   * Wialon keeps one per session, so export before running anything else.
   *
   * `compress` is forced to 0. Wialon gzips the file by default, which is
   * right for a browser following a download link and wrong for anything that
   * reads the bytes: a gzipped body labelled `application/pdf` saves as a file
   * no reader opens.
   *
   * @example
   * await sdk.reports.execReport({ ... });
   * const file = await sdk.reports.exportResult({ format: "pdf", fileName: "Mileage" });
   */
  async exportResult(
    params: WialonExportResultParams
  ): Promise<WialonFileResponse & { fileName: string }> {
    const file = await this.transport.callForFile(
      "report/export_result",
      {
        format: WIALON_EXPORT_FORMATS[params.format],
        compress: 0,
        ...(params.fileName ? { outputFileName: params.fileName } : {}),
        ...(params.pageOrientation
          ? { pageOrientation: params.pageOrientation }
          : {}),
        ...(params.pageSize ? { pageSize: params.pageSize } : {}),
        ...(params.attachMap ? { attachMap: 1 } : {}),
      },
      { sid: this.requireSessionId() }
    );

    return {
      ...file,
      fileName:
        file.fileName ?? `${params.fileName ?? "report"}.${extensionFor(params.format)}`,
    };
  }
}

/** Wialon's format names and the extensions they actually produce. */
function extensionFor(format: WialonExportFormat): string {
  return format === "xls" ? "xls" : format;
}
