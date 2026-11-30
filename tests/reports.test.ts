import { describe, expect, it, vi } from "vitest";
import { WialonSdk } from "../src";

function createLoggedInSdk(fetchMock: ReturnType<typeof vi.fn>) {
  const sdk = new WialonSdk({ fetch: fetchMock as typeof fetch });
  sdk.auth.useSession("sid-123");
  return sdk;
}

function sentCall(fetchMock: ReturnType<typeof vi.fn>, index = 0) {
  const body = new URLSearchParams(
    fetchMock.mock.calls[index]?.[1]?.body as string
  );
  return {
    svc: body.get("svc"),
    params: JSON.parse(body.get("params") as string),
    sid: body.get("sid"),
  };
}

const execResponse = {
  reportResult: {
    msgsRendered: 12,
    stats: [["Report", "Trips"]],
    tables: [
      {
        name: "unit_trips",
        label: "Trips",
        flags: 0,
        rows: 3,
        level: 0,
        columns: 4,
        header: ["Start", "End", "Duration", "Mileage"],
        total: ["", "", "1:12:00", "42 km"],
      },
    ],
    attachments: [],
  },
};

describe("ReportsService", () => {
  describe("execReport()", () => {
    it("calls report/exec_report with the session and the interval", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(execResponse), { status: 200 })
        );
      const sdk = createLoggedInSdk(fetchMock);

      const result = await sdk.reports.execReport({
        reportResourceId: 700,
        reportTemplateId: 12,
        reportObjectId: 12345,
        interval: { from: 1700000000, to: 1700100000, flags: 0 },
      });

      const { svc, params, sid } = sentCall(fetchMock);
      expect(svc).toBe("report/exec_report");
      expect(sid).toBe("sid-123");
      expect(params.reportResourceId).toBe(700);
      expect(params.interval).toEqual({
        from: 1700000000,
        to: 1700100000,
        flags: 0,
      });
      expect(result.reportResult.tables[0]?.rows).toBe(3);
    });

    it("defaults reportObjectSecId to 0 but lets the caller set it", async () => {
      // A Response body can only be read once, so each call needs its own.
      const fetchMock = vi
        .fn()
        .mockImplementation(() =>
          Promise.resolve(new Response(JSON.stringify(execResponse), { status: 200 }))
        );
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.reports.execReport({
        reportResourceId: 700,
        reportTemplateId: 12,
        reportObjectId: 12345,
        interval: { from: 1, to: 2, flags: 0 },
      });
      expect(sentCall(fetchMock, 0).params.reportObjectSecId).toBe(0);

      await sdk.reports.execReport({
        reportResourceId: 700,
        reportTemplateId: 12,
        reportObjectId: 12345,
        reportObjectSecId: 999,
        interval: { from: 1, to: 2, flags: 0 },
      });
      expect(sentCall(fetchMock, 1).params.reportObjectSecId).toBe(999);
    });
  });

  describe("getResultRows()", () => {
    it("sends the table index and the row range", async () => {
      const rows = [
        { n: 1, t1: 1700000000, t2: 1700000600, d: 600, c: ["a", "b"] },
      ];
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify(rows), { status: 200 })
        );
      const sdk = createLoggedInSdk(fetchMock);

      const result = await sdk.reports.getResultRows(0, 0, 200);

      const { svc, params } = sentCall(fetchMock);
      expect(svc).toBe("report/get_result_rows");
      expect(params).toEqual({ tableIndex: 0, indexFrom: 0, indexTo: 200 });
      expect(result).toHaveLength(1);
    });
  });

  describe("cleanupResult()", () => {
    it("calls report/cleanup_result", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(new Response("{}", { status: 200 }));
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.reports.cleanupResult();

      expect(sentCall(fetchMock).svc).toBe("report/cleanup_result");
    });
  });

  describe("getReportTables()", () => {
    it("calls report/get_report_tables", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(new Response("[]", { status: 200 }));
      const sdk = createLoggedInSdk(fetchMock);

      await sdk.reports.getReportTables();

      expect(sentCall(fetchMock).svc).toBe("report/get_report_tables");
    });
  });
});

describe("exportResult()", () => {
  function fileResponse(body: string, contentType: string, disposition?: string) {
    const headers = new Headers({ "content-type": contentType });
    if (disposition) headers.set("content-disposition", disposition);
    return new Response(body, { status: 200, headers });
  }

  it("asks report/export_result for an uncompressed PDF", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(fileResponse("%PDF-1.4 ...", "application/pdf"));
    const sdk = createLoggedInSdk(fetchMock);

    await sdk.reports.exportResult({ format: "pdf", fileName: "Mileage" });

    const call = sentCall(fetchMock);
    expect(call.svc).toBe("report/export_result");
    expect(call.sid).toBe("sid-123");
    expect(call.params.format).toBe(2);
    // Wialon gzips the file unless told not to, and a gzipped body handed
    // to the browser as application/pdf downloads as an unopenable file.
    expect(call.params.compress).toBe(0);
    expect(call.params.outputFileName).toBe("Mileage");
  });

  it("returns the bytes with the name Wialon gave them", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      fileResponse(
        "%PDF-1.4 ...",
        "application/pdf",
        'attachment; filename="Mileage.pdf"'
      )
    );
    const sdk = createLoggedInSdk(fetchMock);

    const file = await sdk.reports.exportResult({ format: "pdf" });

    expect(file.contentType).toBe("application/pdf");
    expect(file.fileName).toBe("Mileage.pdf");
    expect(file.bytes.byteLength).toBeGreaterThan(0);
  });

  it("names the file itself when the response does not", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(fileResponse("a,b\n1,2", "text/csv"));
    const sdk = createLoggedInSdk(fetchMock);

    const file = await sdk.reports.exportResult({
      format: "csv",
      fileName: "Trips",
    });

    expect(file.fileName).toBe("Trips.csv");
  });

  // Wialon answers a failed export with JSON, at HTTP 200, where the caller
  // is expecting a file — an unchecked body would download as a PDF holding
  // the text {"error":4}.
  it("raises the error Wialon reports instead of downloading it", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(fileResponse('{"error":4}', "application/json"));
    const sdk = createLoggedInSdk(fetchMock);

    await expect(sdk.reports.exportResult({ format: "pdf" })).rejects.toThrow(
      /4|invalid/i
    );
  });
});
