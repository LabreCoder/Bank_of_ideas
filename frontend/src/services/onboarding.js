import { api } from "./api";

// Tour de boas-vindas (v1): progresso da própria conta (docs/onboarding/PLANO_TOUR.md).
export const onboardingApi = {
  get: () => api.get("/auth/me/onboarding"),
  update: (patch) => api.put("/auth/me/onboarding", patch),
};
