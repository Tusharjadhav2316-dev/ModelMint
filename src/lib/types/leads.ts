export type LeadEmailStatusResponse = "sent" | "failed" | "unavailable";

export interface SubmitLeadSuccessResponse {
  ok: true;
  leadStatus: "saved";
  emailStatus: LeadEmailStatusResponse;
  replayed: boolean;
}

export interface SubmitLeadErrorResponse {
  ok: false;
  code:
    | "INVALID_REQUEST"
    | "RATE_LIMITED"
    | "LEADS_UNAVAILABLE"
    | "LEAD_SAVE_FAILED";
  error: string;
  retryable: boolean;
}

export type SubmitLeadResponse =
  | SubmitLeadSuccessResponse
  | SubmitLeadErrorResponse;
