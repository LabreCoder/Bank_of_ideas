import { api } from "./api";

// Guided tours: the account's own progress (docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md Part 2).
export const onboardingApi = {
  get: () => api.get("/auth/me/onboarding"),
  update: (patch) => api.put("/auth/me/onboarding", patch),
  // Last step of a tour: records the version completed and closes the tour.
  complete: (tour, version) => api.post("/auth/me/onboarding/complete", { tour, version }),
};
