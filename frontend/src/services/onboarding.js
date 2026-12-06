import { api } from "./api";

// Welcome tour (v1): the account's own progress (docs/tours-and-help/04-plan-and-execution.md).
export const onboardingApi = {
  get: () => api.get("/auth/me/onboarding"),
  update: (patch) => api.put("/auth/me/onboarding", patch),
};
