import { ApiError, apiGetText } from "@/lib/api";

export function resumePreviewPath(): string {
  return "/api/v1/resumes/me/preview";
}

/** Never leaks "HTTP 500" or server detail to the candidate. */
export function userFacingPreviewError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 403) {
      return "Sign in again to preview your resume.";
    }
    if (err.status === 404) {
      return "No resume to preview yet. Add your details first.";
    }
    if (err.status === 422) {
      return "Your resume is missing details needed for a preview.";
    }
    if (err.status >= 500) {
      return "We couldn’t build your preview right now. Try again in a moment.";
    }
  }
  if (err instanceof TypeError) {
    return "Network issue. Check your connection and try again.";
  }
  return "We couldn’t load your resume preview.";
}

export async function fetchResumePreviewHtml(): Promise<string> {
  return apiGetText(resumePreviewPath());
}
