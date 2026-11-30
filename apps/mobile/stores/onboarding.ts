import { create } from "zustand";

export type ResumePath = "upload" | "manual" | null;

type OnboardingState = {
  language: string;
  first: string;
  last: string;
  email: string;
  country: string;
  phone: string;
  consents: boolean;
  resumePath: ResumePath;
  setLanguage: (language: string) => void;
  setFirst: (first: string) => void;
  setLast: (last: string) => void;
  setEmail: (email: string) => void;
  setCountry: (country: string) => void;
  setPhone: (phone: string) => void;
  setConsents: (consents: boolean) => void;
  setResumePath: (resumePath: ResumePath) => void;
};

export const useOnboardingStore = create<OnboardingState>((set) => ({
  language: "English",
  first: "",
  last: "",
  email: "",
  country: "",
  phone: "",
  consents: false,
  resumePath: null,
  setLanguage: (language) => set({ language }),
  setFirst: (first) => set({ first }),
  setLast: (last) => set({ last }),
  setEmail: (email) => set({ email }),
  setCountry: (country) => set({ country }),
  setPhone: (phone) => set({ phone }),
  setConsents: (consents) => set({ consents }),
  setResumePath: (resumePath) => set({ resumePath }),
}));
