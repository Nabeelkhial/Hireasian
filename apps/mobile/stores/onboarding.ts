import { create } from "zustand";

export type ResumePath = "upload" | "template" | null;

export type OnboardingAuthMode = "create" | "signin";

type ChipField =
  | "roles"
  | "locations"
  | "workModes"
  | "industries"
  | "skills"
  | "spokenLanguages";

type SingleField =
  | "seniority"
  | "salaryBand"
  | "rightToWork"
  | "lookingStatus"
  | "careerStage"
  | "nextGoal"
  | "noticePeriod"
  | "englishLevel";

type OnboardingState = {
  language: string;
  first: string;
  last: string;
  email: string;
  password: string;
  authMode: OnboardingAuthMode;
  country: string;
  phone: string;
  consents: boolean;
  resumePath: ResumePath;
  roles: string[];
  locations: string[];
  workModes: string[];
  industries: string[];
  skills: string[];
  spokenLanguages: string[];
  seniority: string | null;
  salaryBand: string | null;
  rightToWork: string | null;
  lookingStatus: string | null;
  careerStage: string | null;
  nextGoal: string | null;
  noticePeriod: string | null;
  englishLevel: string | null;
  showProfile: boolean;
  shareWithEmployers: boolean;
  emailTips: boolean;
  setLanguage: (language: string) => void;
  setFirst: (first: string) => void;
  setLast: (last: string) => void;
  setEmail: (email: string) => void;
  setPassword: (password: string) => void;
  setAuthMode: (authMode: OnboardingAuthMode) => void;
  setCountry: (country: string) => void;
  setPhone: (phone: string) => void;
  setConsents: (consents: boolean) => void;
  setResumePath: (resumePath: ResumePath) => void;
  toggleChip: (field: ChipField, value: string, multi: boolean) => void;
  setSingle: (field: SingleField, value: string) => void;
  setPrivacy: (
    key: "showProfile" | "shareWithEmployers" | "emailTips",
    value: boolean,
  ) => void;
  hydratePersona: ( partial: Partial<OnboardingState>) => void;
};

export const useOnboardingStore = create<OnboardingState>((set) => ({
  language: "English",
  first: "",
  last: "",
  email: "",
  password: "",
  authMode: "create",
  country: "",
  phone: "",
  consents: false,
  resumePath: null,
  roles: [],
  locations: [],
  workModes: [],
  industries: [],
  skills: [],
  spokenLanguages: [],
  seniority: null,
  salaryBand: null,
  rightToWork: null,
  lookingStatus: null,
  careerStage: null,
  nextGoal: null,
  noticePeriod: null,
  englishLevel: null,
  showProfile: true,
  shareWithEmployers: true,
  emailTips: false,
  setLanguage: (language) => set({ language }),
  setFirst: (first) => set({ first }),
  setLast: (last) => set({ last }),
  setEmail: (email) => set({ email }),
  setPassword: (password) => set({ password }),
  setAuthMode: (authMode) => set({ authMode }),
  setCountry: (country) => set({ country }),
  setPhone: (phone) => set({ phone }),
  setConsents: (consents) => set({ consents }),
  setResumePath: (resumePath) => set({ resumePath }),
  toggleChip: (field, value, multi) =>
    set((s) => {
      const cur = s[field];
      if (!multi) {
        return { [field]: cur.includes(value) ? [] : [value] } as Partial<OnboardingState>;
      }
      const max = field === "roles" ? 5 : 99;
      if (!cur.includes(value) && cur.length >= max) return s;
      return {
        [field]: cur.includes(value)
          ? cur.filter((v) => v !== value)
          : [...cur, value],
      } as Partial<OnboardingState>;
    }),
  setSingle: (field, value) => set({ [field]: value } as Partial<OnboardingState>),
  setPrivacy: (key, value) => set({ [key]: value } as Partial<OnboardingState>),
  hydratePersona: (partial) => set(partial),
}));
