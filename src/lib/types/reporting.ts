export interface PublishReportSuccessResponse {
  ok: true;
  report: {
    slug: string;
    url: string;
    expiresAt: string;
    replayed: boolean;
  };
}

export interface PublishReportErrorResponse {
  ok: false;
  code:
    | "INVALID_REQUEST"
    | "RATE_LIMITED"
    | "REPORTS_UNAVAILABLE"
    | "REPORT_NOT_PUBLISHABLE"
    | "PUBLISH_FAILED";
  error: string;
  retryable: boolean;
}

export type PublishReportResponse =
  | PublishReportSuccessResponse
  | PublishReportErrorResponse;
