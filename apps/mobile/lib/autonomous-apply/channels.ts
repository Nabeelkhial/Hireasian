/** Submission channels the candidate authorises. Employer career-site forms are a separate, explicit opt-in. */
export function consentChannels(careerSites: boolean): string[] {
  return careerSites ? ["hireasian_inplatform", "browser_form"] : ["hireasian_inplatform"];
}
