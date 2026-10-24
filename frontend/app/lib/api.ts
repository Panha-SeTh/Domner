/**
 * Typed client for the MyPath backend.
 *
 * Mirrors `backend/openapi.yaml`. Field names are the backend's snake_case —
 * translation into the shapes the pages render happens in `adapters.ts`, so
 * there is exactly one place to look when the API changes.
 */

/**
 * The browser calls the API through this site, at /api — see the rewrite in
 * next.config.ts. Same-origin requests need no CORS headers, and the session
 * cookie is written on this site's own domain. Server-side code
 * (app/lib/api.server.ts) talks to the API directly.
 */
const API_BASE = "/api";

export interface ApiInfoCheck {
  isRisky: boolean;
  reasons: string[];
  source: string | null;
  sourceUrl: string | null;
  sourceType: "official" | "organisation" | "news" | "social_media" | "unknown";
  verifiedStatus: "verified" | "flagged" | "unverified";
  lastVerified: string | null;
  summary: string;
}

export interface ApiScholarship {
  id: number;
  title: string;
  provider: string;
  provider_type: string;
  description: string;
  amount: string;
  coverage: string;
  eligibility: string;
  degree_level: string | null;
  field_of_study: string | null;
  documents: string[];
  application_process: string | null;
  deadline: string | null;
  deadline_note: string | null;
  application_link: string;
  image_url: string | null;
  country: string;
  opportunity_type: string;
  source: string;
  source_url: string;
  source_type: string;
  verified_status: string;
  last_verified: string | null;
  /** The admin who last checked it; null when nobody has, or the date came from the sheet. */
  last_verified_by: number | null;
  safety_warnings: string[];
  /** Soft delete: hidden from students, still visible and restorable in admin. */
  archived_at: string | null;
  archived_by: number | null;
  edited_at: string | null;
  edited_by: number | null;
  infoCheck: ApiInfoCheck;
}

/**
 * Detail-page shape: the API row plus the curated spreadsheet fields the page
 * falls back to when no backend row exists yet. `eligibility` and
 * `application_process` are widened because the sheet stores bullets.
 */
export type ScholarshipDetailData = {
  scholarship: Omit<ApiScholarship, "eligibility" | "application_process"> & {
    eligibility: string | string[];
    application_process: string | string[] | null;
    category?: string;
    benefits?: string[];
    target_majors?: string[];
    slug?: string;
  };
  infoCheck: ApiInfoCheck;
};

/** The editable fields an admin can write. Provenance is derived by the server. */
export interface ScholarshipInput {
  title?: string;
  provider?: string;
  provider_type?: string;
  description?: string;
  amount?: string | null;
  coverage?: string | null;
  eligibility?: string | null;
  degree_level?: string | null;
  field_of_study?: string | null;
  documents?: string[];
  application_process?: string | null;
  deadline?: string | null;
  deadline_note?: string | null;
  application_link?: string;
  image_url?: string | null;
  country?: string | null;
  opportunity_type?: string;
}

export interface ApiAuditEntry {
  id: number;
  entity: string;
  row_id: number;
  action: "create" | "update" | "archive" | "restore";
  actor_id: number | null;
  actor_name?: string | null;
  changes: Record<string, { from?: unknown; to?: unknown }>;
  reason: string | null;
  created_at: string;
}

export interface ApiCareer {
  id: number;
  title: string;
  category: string;
  description: string;
  responsibilities: string | null;
  average_salary: string | null;
  growth_outlook: string | null;
  education_required: string | null;
  personality_fit: string | null;
  required_skills: string[];
  related_majors: string[];
  source: string | null;
  source_url: string | null;
  archived_at: string | null;
  archived_by: number | null;
  edited_at: string | null;
  edited_by: number | null;
}

export interface ApiMajor {
  id: number;
  name: string;
  field: string;
  description: string;
  duration: string | null;
  degree_type: string | null;
  subjects: string[];
  personality_fit: string | null;
  job_market_demand: string | null;
  related_careers: string[];
  universities: string[];
  related_scholarships: string[];
  source: string | null;
  source_url: string | null;
  archived_at: string | null;
  archived_by: number | null;
  edited_at: string | null;
  edited_by: number | null;
}

export interface ApiUniversity {
  id: number;
  slug: string | null;
  name: string;
  short_name: string | null;
  country: string;
  city: string;
  type: string | null;
  ranking: number | null;
  description: string;
  website: string;
  phone: string | null;
  established: string | null;
  student_count: string | null;
  image_url: string | null;
  tuition_range: string | null;
  acceptance_rate: string | null;
  programs: string[];
  scholarships: string[];
  source: string;
  source_url: string;
  archived_at: string | null;
  archived_by: number | null;
  edited_at: string | null;
  edited_by: number | null;
}

/** Editable fields for the catalogue write endpoints. */
export interface CareerInput {
  title?: string;
  category?: string;
  description?: string;
  responsibilities?: string | null;
  average_salary?: string | null;
  growth_outlook?: string | null;
  education_required?: string | null;
  personality_fit?: string | null;
  required_skills?: string[];
  related_majors?: string[];
}

export interface MajorInput {
  name?: string;
  field?: string;
  description?: string;
  duration?: string | null;
  degree_type?: string | null;
  subjects?: string[];
  personality_fit?: string | null;
  job_market_demand?: string | null;
  related_careers?: string[];
  universities?: string[];
  related_scholarships?: string[];
}

export interface UniversityInput {
  slug?: string | null;
  name?: string;
  short_name?: string | null;
  country?: string | null;
  city?: string | null;
  type?: string | null;
  ranking?: number | null;
  description?: string;
  website?: string;
  phone?: string | null;
  established?: string | null;
  student_count?: string | null;
  image_url?: string | null;
  tuition_range?: string | null;
  acceptance_rate?: string | null;
  programs?: string[];
  scholarships?: string[];
}

export type SavedItemType = "scholarship" | "major" | "career" | "university";

export interface ApiSavedItem {
  user_id: number;
  item_type: SavedItemType;
  item_id: number;
  slug?: string | null;
  saved_at: string;
  title: string;
  subtitle: string | null;
  image: string | null;
}

export type RiskLevel = "low" | "caution" | "high";
export type RequestStatus = "pending" | "reviewing" | "resolved";
export type Verdict = "legitimate" | "scam" | "outdated" | "unverifiable";

export interface ApiLinkCheck {
  score: number;
  level: RiskLevel;
  findings: string[];
  passed: string[];
  hostname: string | null;
  sourceType: string;
}

/** One stage of the automated pipeline, as it completed. */
export interface ApiReportStep {
  key: "normalize" | "cache" | "fetch" | "rules" | "ai";
  label: string;
  /** `failed` and `skipped` are normal — the report is still valid without them. */
  status: "ok" | "warning" | "failed" | "skipped";
  detail: string;
  durationMs: number;
}

/**
 * The full automated report: normalisation, cache, scrape, rule screening and
 * AI assessment.
 *
 * Note `trustScore` counts the OPPOSITE way to `ApiLinkCheck.score`. Here
 * higher is safer, because it is shown to students as confidence; there higher
 * is riskier. Never render one with the other's colour scale.
 */
export interface ApiVerificationReport {
  url: string;
  urlHash: string;
  hostname: string | null;
  /** 0–100, higher is SAFER. */
  trustScore: number;
  level: RiskLevel;
  summary: string;
  steps: ApiReportStep[];
  findings: string[];
  passed: string[];
  sourceType: string;
  engine: "rules" | "rules+ai";
  cached: boolean;
  checkedAt: string;
  ai: {
    providerCredibility: "named_and_checkable" | "named_but_unverifiable" | "not_named";
    eligibilityTransparency: "clear" | "partial" | "absent";
  } | null;
}

export interface ApiVerificationRequest {
  id: number;
  user_id: number | null;
  scholarship_id: number | null;
  submitted_url: string | null;
  submitted_title: string;
  note: string | null;
  auto_check: ApiLinkCheck | null;
  /**
   * The full pipeline report, attached in the background after the request was
   * accepted. Null until it lands, and null for good if the page could never be
   * read — so always render `auto_check` as the fallback, never assume this.
   */
  auto_report: ApiVerificationReport | null;
  status: RequestStatus;
  verdict: Verdict | null;
  admin_response: string | null;
  reviewed_by: number | null;
  reviewed_at: string | null;
  read_by_user: boolean;
  created_at: string;
  submitted_by_name?: string | null;
  submitted_by_email?: string | null;
  reviewed_by_name?: string | null;
  /** Screenshots the student attached. Removed 90 days after the answer. */
  attachments?: ApiVerificationAttachment[];
}

export interface ApiVerificationAttachment {
  id: number;
  mime: string;
  width: number;
  height: number;
  size_bytes: number;
  created_at: string;
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public data?: any) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * A request that never reached the API.
 *
 * The browser calls the API through this site (see the rewrite in
 * next.config.ts), so this means the site's own proxy could not reach the
 * API, or the proxy itself failed. A bare `fetch` failure hides that behind
 * "Failed to fetch", so it is spelled out instead.
 */
const unreachable = (): ApiError =>
  new ApiError(
    0,
    "Cannot reach the API through this site. Check that the API is running and that the site's API URL is correct."
  );

/** fetch, with a network failure turned into an ApiError instead of a TypeError. */
async function request(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${API_BASE}${path}`, { credentials: "include", ...init });
  } catch {
    throw unreachable();
  }
}

async function get<T>(path: string): Promise<T> {
  const res = await request(path);

  if (!res.ok) {
    // The backend always answers JSON, including for errors.
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const fetchScholarships = (options: { includeArchived?: boolean } = {}) =>
  get<ApiScholarship[]>(`/scholarships${options.includeArchived ? "?includeArchived=1" : ""}`);

export const fetchScholarship = (id: number | string) =>
  get<{ title: string; scholarship: ApiScholarship; infoCheck: ApiInfoCheck }>(
    `/scholarships/${id}`
  );

/* ------------------------------------------------------------------ */
/* Catalogue editing — admins only                                     */
/* ------------------------------------------------------------------ */

export const createScholarship = (input: ScholarshipInput) =>
  sendJson<{ scholarship: ApiScholarship; infoCheck: ApiInfoCheck }>("POST", "/scholarships", input);

export const updateScholarship = (id: number, input: ScholarshipInput) =>
  sendJson<{ scholarship: ApiScholarship; infoCheck: ApiInfoCheck }>("PATCH", `/scholarships/${id}`, input);

export const archiveScholarship = (id: number, reason?: string) =>
  sendJson<{ scholarship: ApiScholarship }>("POST", `/scholarships/${id}/archive`, reason ? { reason } : {});

export const restoreScholarship = (id: number) =>
  sendJson<{ scholarship: ApiScholarship }>("POST", `/scholarships/${id}/restore`, {});

export const fetchScholarshipHistory = (id: number) => get<ApiAuditEntry[]>(`/scholarships/${id}/history`);

/** Download a CSV export as a blob, so the caller can trigger a download. */
export const exportCsv = async (path: string): Promise<Blob> => {
  const res = await request(path);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.error || `Request failed (${res.status})`);
  }
  return res.blob();
};

const exportPath = (base: string, includeArchived: boolean) =>
  `${base}/export?includeArchived=${includeArchived ? 1 : 0}`;

export const exportScholarshipsCsv = (includeArchived = false) =>
  exportCsv(exportPath("/scholarships", includeArchived));
export const exportCareersCsv = (includeArchived = false) =>
  exportCsv(exportPath("/careers", includeArchived));
export const exportMajorsCsv = (includeArchived = false) =>
  exportCsv(exportPath("/majors", includeArchived));
export const exportUniversitiesCsv = (includeArchived = false) =>
  exportCsv(exportPath("/universities", includeArchived));

const listPath = (base: string, options: { includeArchived?: boolean } = {}) =>
  `${base}${options.includeArchived ? "?includeArchived=1" : ""}`;

export const fetchCareers = (options: { includeArchived?: boolean } = {}) =>
  get<ApiCareer[]>(listPath("/careers", options));
export const fetchCareer = (id: number | string) => get<ApiCareer>(`/careers/${id}`);

export const fetchMajors = (options: { includeArchived?: boolean } = {}) =>
  get<ApiMajor[]>(listPath("/majors", options));
export const fetchMajor = (id: number | string) => get<ApiMajor>(`/majors/${id}`);

export const fetchUniversities = (options: { includeArchived?: boolean } = {}) =>
  get<ApiUniversity[]>(listPath("/universities", options));
export const fetchUniversity = (id: number | string) => get<ApiUniversity>(`/universities/${id}`);

/* ------------------------------------------------------------------ */
/* Catalogue editing — admins only                                     */
/* ------------------------------------------------------------------ */

export const createCareer = (input: CareerInput) =>
  sendJson<{ career: ApiCareer }>("POST", "/careers", input);
export const updateCareer = (id: number, input: CareerInput) =>
  sendJson<{ career: ApiCareer }>("PATCH", `/careers/${id}`, input);
export const archiveCareer = (id: number, reason?: string) =>
  sendJson<{ career: ApiCareer }>("POST", `/careers/${id}/archive`, reason ? { reason } : {});
export const restoreCareer = (id: number) =>
  sendJson<{ career: ApiCareer }>("POST", `/careers/${id}/restore`, {});
export const fetchCareerHistory = (id: number) => get<ApiAuditEntry[]>(`/careers/${id}/history`);

export const createMajor = (input: MajorInput) =>
  sendJson<{ major: ApiMajor }>("POST", "/majors", input);
export const updateMajor = (id: number, input: MajorInput) =>
  sendJson<{ major: ApiMajor }>("PATCH", `/majors/${id}`, input);
export const archiveMajor = (id: number, reason?: string) =>
  sendJson<{ major: ApiMajor }>("POST", `/majors/${id}/archive`, reason ? { reason } : {});
export const restoreMajor = (id: number) =>
  sendJson<{ major: ApiMajor }>("POST", `/majors/${id}/restore`, {});
export const fetchMajorHistory = (id: number) => get<ApiAuditEntry[]>(`/majors/${id}/history`);

export const createUniversity = (input: UniversityInput) =>
  sendJson<{ university: ApiUniversity }>("POST", "/universities", input);
export const updateUniversity = (id: number, input: UniversityInput) =>
  sendJson<{ university: ApiUniversity }>("PATCH", `/universities/${id}`, input);
export const archiveUniversity = (id: number, reason?: string) =>
  sendJson<{ university: ApiUniversity }>("POST", `/universities/${id}/archive`, reason ? { reason } : {});
export const restoreUniversity = (id: number) =>
  sendJson<{ university: ApiUniversity }>("POST", `/universities/${id}/restore`, {});
export const fetchUniversityHistory = (id: number) =>
  get<ApiAuditEntry[]>(`/universities/${id}/history`);

/* ------------------------------------------------------------------ */
/* Saved items — all require a session                                 */
/* ------------------------------------------------------------------ */

export const fetchSavedItems = () => get<ApiSavedItem[]>("/saved");

async function send(method: "POST" | "DELETE", path: string): Promise<void> {
  const res = await request(path, { method });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.error || `Request failed (${res.status})`);
  }
}

export const saveItem = (type: SavedItemType, id: number | string) =>
  send("POST", `/saved/${type}/${encodeURIComponent(id)}`);

export const unsaveItem = (type: SavedItemType, id: number | string) =>
  send("DELETE", `/saved/${type}/${encodeURIComponent(id)}`);

/* ------------------------------------------------------------------ */
/* Verification requests — the DMIL loop                               */
/* ------------------------------------------------------------------ */

async function sendJson<T>(method: string, path: string, body: unknown): Promise<T> {
  const res = await request(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`);
  return data as T;
}

export interface SubmitVerificationInput {
  url?: string;
  title?: string;
  note?: string;
  scholarshipId?: number;
  /** Up to three screenshots, already downscaled (see lib/imageResize.ts). */
  images?: Blob[];
}

type SubmitResult = { request: ApiVerificationRequest; autoCheck: ApiLinkCheck };

/** JSON when there is nothing to upload; multipart when there are screenshots. */
export const submitVerificationRequest = async ({ images, ...fields }: SubmitVerificationInput) => {
  if (!images?.length) return sendJson<SubmitResult>("POST", "/verification-requests", fields);

  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) form.append(key, String(value));
  }
  images.forEach((image, i) => form.append("images", image, `screenshot-${i + 1}.jpg`));

  // No Content-Type header: the browser sets the multipart boundary itself.
  const res = await request("/verification-requests", {
    method: "POST",
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`, data);
  return data as SubmitResult;
};

/**
 * One screenshot, as a Blob. Fetched rather than put in an <img src> because
 * the endpoint needs the session cookie, and an <img> to another origin will
 * not reliably send it.
 */
export const fetchVerificationAttachment = async (requestId: number, attachmentId: number) => {
  const res = await request(
    `/verification-requests/${requestId}/attachments/${attachmentId}`
  );
  if (!res.ok) throw new ApiError(res.status, `Could not load image (${res.status})`);
  return res.blob();
};

/* ------------------------------------------------------------------ */
/* Automated link checks — the instant answer                          */
/* ------------------------------------------------------------------ */

/** One-shot check. Resolves when the whole pipeline has finished. */
export const checkLinkNow = (url: string, note?: string) =>
  sendJson<{ report: ApiVerificationReport }>("POST", "/link-checks", { url, note });

export interface LinkCheckStreamHandlers {
  onStep?: (step: ApiReportStep) => void;
  onReport?: (report: ApiVerificationReport) => void;
  onError?: (message: string) => void;
}

/**
 * The same check, but each step arrives as it completes.
 *
 * Returns a cancel function — call it when the component unmounts or the
 * student edits the link, or the browser keeps the connection open and
 * EventSource silently reconnects on close, re-running the whole check.
 *
 * `withCredentials` is what carries the session cookie cross-origin; the API's
 * CORS allowlist already permits it.
 */
export function streamLinkCheck(url: string, handlers: LinkCheckStreamHandlers): () => void {
  const source = new EventSource(
    `${API_BASE}/link-checks/stream?url=${encodeURIComponent(url)}`,
    { withCredentials: true }
  );

  let finished = false;
  const close = () => {
    finished = true;
    source.close();
  };

  source.addEventListener("step", (event) => {
    try {
      handlers.onStep?.(JSON.parse((event as MessageEvent).data));
    } catch {
      // A malformed frame is not worth failing the whole check over.
    }
  });

  source.addEventListener("report", (event) => {
    try {
      handlers.onReport?.(JSON.parse((event as MessageEvent).data));
    } catch {
      handlers.onError?.("The report could not be read.");
    }
    close();
  });

  source.addEventListener("error", (event) => {
    // Two different things arrive here: our own `error` event, which carries a
    // message, and EventSource's transport error, which carries none. Only the
    // second means the connection itself failed.
    const data = (event as MessageEvent).data;
    if (data) {
      try {
        handlers.onError?.(JSON.parse(data).error);
      } catch {
        handlers.onError?.("The check could not be completed.");
      }
    } else if (!finished) {
      handlers.onError?.("The connection to the checker was lost.");
    }
    close();
  });

  return close;
}

/** The student's own requests, with a count of answers they haven't opened. */
export const fetchMyVerificationRequests = () =>
  get<{ requests: ApiVerificationRequest[]; unread: number }>("/verification-requests");

export const fetchVerificationRequest = (id: number) =>
  get<ApiVerificationRequest>(`/verification-requests/${id}`);

/** Admin only. */
export const fetchVerificationQueue = (status?: RequestStatus) =>
  get<ApiVerificationRequest[]>(
    `/verification-requests/all${status ? `?status=${status}` : ""}`
  );

/** Admin only. */
export const reviewVerificationRequest = (
  id: number,
  input: { status: RequestStatus; verdict?: Verdict | null; response?: string }
) => sendJson<ApiVerificationRequest>("PATCH", `/verification-requests/${id}`, input);

/** Admin only. Records that you checked the listing against its source (MVP #8). */
export const markScholarshipChecked = (id: number) =>
  sendJson<{ scholarship: ApiScholarship; infoCheck: ApiInfoCheck }>(
    "POST",
    `/scholarships/${id}/verify`,
    {}
  );

/* ------------------------------------------------------------------ */
/* Marketing Campaigns & Ads — Admins + Public                         */
/* ------------------------------------------------------------------ */

export interface ApiCampaign {
  id: number;
  title: string;
  tagline: string | null;
  trigger_param: string | null;
  type: "image" | "video";
  media_url: string;
  link_url: string;
  cta_text: string;
  countdown_seconds: number;
  is_active: boolean;
  priority: number;
  clicks: number;
  impressions: number;
  created_at: string;
  updated_at: string;
}

export interface CampaignInput {
  title: string;
  tagline?: string | null;
  trigger_param?: string | null;
  type: "image" | "video";
  media_url: string;
  link_url: string;
  cta_text?: string;
  countdown_seconds?: number;
  is_active?: boolean;
  priority?: number;
}

export const fetchPublicCampaigns = () => get<ApiCampaign[]>("/campaigns");
export const fetchAdminCampaigns = () => get<ApiCampaign[]>("/campaigns/admin");
export const createCampaign = (input: CampaignInput) => sendJson<ApiCampaign>("POST", "/campaigns", input);
export const updateCampaign = (id: number, input: Partial<CampaignInput>) => sendJson<ApiCampaign>("PATCH", `/campaigns/${id}`, input);
export const deleteCampaign = (id: number) => sendJson<{ message: string }>("DELETE", `/campaigns/${id}`, {});
export const trackCampaign = (id: number, metric: "click" | "impression") => sendJson<void>("POST", `/campaigns/${id}/track`, { metric });
export const resolveShortenedUrl = (url: string) => sendJson<{ resolvedUrl: string }>("POST", "/campaigns/resolve-url", { url });

export interface UploadMediaResponse {
  url: string;
  filename: string;
  type: "image" | "video";
}

export async function uploadCampaignMedia(file: File): Promise<UploadMediaResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await request("/campaigns/upload", {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    let errorMsg = "Failed to upload file";
    if (res.status === 413) {
      errorMsg = "File exceeds the 150MB limit. Please upload a file smaller than 150MB or use a YouTube / TikTok video link.";
    }
    let errData;
    try {
      errData = await res.json();
      if (errData.error) errorMsg = errData.error;
    } catch {
      // ignore
    }
    throw new ApiError(res.status, errorMsg, errData);
  }

  return await res.json();
}

export interface InquiryInput {
  organization: string;
  contact: string;
  message: string;
  sourcePage?: string;
}

export interface InquiryResponse {
  success: boolean;
  id?: number;
  telegramSent?: boolean;
  message: string;
}

export const submitInquiry = (input: InquiryInput) =>
  sendJson<InquiryResponse>("POST", "/inquiries", input);

export interface GenerateAbaQrInput {
  amount: number;
  currency?: string;
  items?: Array<{ name: string; quantity: number; price: number }>;
  promoCode?: string;
}

export interface GenerateAbaQrResponse {
  success: boolean;
  tran_id: string;
  data: {
    qrString: string;
    qrImage: string;
    abapay_deeplink: string;
    app_store: string;
    play_store: string;
    amount: number;
    currency: string;
    status: {
      code: string;
      message: string;
      trace_id: string;
    }
  };
}

export const generateAbaQr = (input: GenerateAbaQrInput) =>
  sendJson<GenerateAbaQrResponse>("POST", "/payments/aba/generate-qr", input);

export interface PaymentStatusResponse {
  status: string;
}

export const checkPaymentStatus = (tranId: string) =>
  get<PaymentStatusResponse>(`/payments/aba/status/${encodeURIComponent(tranId)}`);

export interface SubmitManualPaymentInput {
  amount: number;
  providerTranId?: string;
  receiptImage?: File;
  promoCode?: string;
}

export const submitManualPayment = async (input: SubmitManualPaymentInput) => {
  const formData = new FormData();
  formData.append("amount", String(input.amount));
  if (input.providerTranId) formData.append("providerTranId", input.providerTranId);
  if (input.receiptImage) formData.append("receiptImage", input.receiptImage);
  if (input.promoCode) formData.append("promoCode", input.promoCode);

  const res = await request("/payments/manual", {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP error! status: ${res.status}`);
  }

  return res.json();
};

/* ------------------------------------------------------------------ */
/* Promo Codes                                                         */
/* ------------------------------------------------------------------ */

export const validatePromoCode = (promoCode: string) =>
  sendJson<{ valid: boolean; discount_percentage: number }>("POST", "/payments/promo/validate", { promoCode });

export const applyPromoCode = (promoCode: string) =>
  sendJson<{ success: boolean; message: string }>("POST", "/payments/promo/apply", { promoCode });

/* ------------------------------------------------------------------ */
/* Admin: Manual Payments Management                                   */
/* ------------------------------------------------------------------ */

export interface ApiManualPayment {
  tran_id: string;
  user_id: number;
  user_name: string;
  user_email: string;
  amount: string;
  status: string;
  provider_tran_id: string | null;
  receipt_key: string | null;
  created_at: string;
  updated_at: string;
}

export const fetchManualPayments = () => get<ApiManualPayment[]>("/payments/manual");
export const approvePayment = (tranId: string) => sendJson("POST", `/payments/${tranId}/approve`, {});
export const rejectPayment = (tranId: string) => sendJson("POST", `/payments/${tranId}/reject`, {});

/* ------------------------------------------------------------------ */
/* Admin: Promo Codes                                                  */
/* ------------------------------------------------------------------ */

export interface ApiPromoCode {
  id: number;
  code: string;
  discount_percentage: number;
  count_limit: number | null;
  usage_count: number;
  deadline: string | null;
  created_at: string;
}

export const fetchPromoCodes = () => get<ApiPromoCode[]>("/admin/promo-codes");
export const createPromoCode = (data: Partial<ApiPromoCode>) =>
  sendJson<ApiPromoCode>("POST", "/admin/promo-codes", data);
export const updatePromoCode = (id: number, data: Partial<ApiPromoCode>) =>
  sendJson<ApiPromoCode>("PUT", `/admin/promo-codes/${id}`, data);
export const deletePromoCode = (id: number) =>
  sendJson<{ success: boolean }>("DELETE", `/admin/promo-codes/${id}`, {});

/* ------------------------------------------------------------------ */
/* Mentors                                                              */
/* ------------------------------------------------------------------ */

export interface ApiMentor {
  id: number;
  name: string;
  role: string;
  organization: string | null;
  specialty: string | null;
  bio: string | null;
  available_sessions: string | null;
  avatar_url: string | null;
  sort_order: number;
  archived_at: string | null;
  archived_by: number | null;
  edited_at: string | null;
  edited_by: number | null;
}

export type MentorInput = Partial<{
  name: string;
  role: string;
  organization: string;
  specialty: string;
  bio: string;
  available_sessions: string;
  avatar_url: string;
  sort_order: number;
}>;

export const fetchMentors = (includeArchived = false) =>
  get<ApiMentor[]>(`/mentors${includeArchived ? "?includeArchived=1" : ""}`);

export const createMentor = (data: MentorInput) =>
  sendJson<{ mentor: ApiMentor }>("POST", "/mentors", data);

export const updateMentor = (id: number, data: MentorInput) =>
  sendJson<{ mentor: ApiMentor }>("PATCH", `/mentors/${id}`, data);

export const archiveMentor = (id: number, reason?: string) =>
  sendJson<{ mentor: ApiMentor }>("POST", `/mentors/${id}/archive`, { reason });

export const restoreMentor = (id: number) =>
  sendJson<{ mentor: ApiMentor }>("POST", `/mentors/${id}/restore`, {});

export const fetchMentorHistory = (id: number) =>
  get<ApiAuditEntry[]>(`/mentors/${id}/history`);

export const uploadMentorAvatar = async (file: File) => {
  const formData = new FormData();
  formData.append("file", file);

  const res = await request("/mentors/upload", {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorData.error || `Upload failed (${res.status})`);
  }

  return res.json() as Promise<{ url: string }>;
};

export const fetchSettings = () => get<Record<string, boolean>>('/settings');
export const updateSetting = (key: string, is_active: boolean) => sendJson<{ message: string }>('PUT', `/settings/${key}`, { is_active });