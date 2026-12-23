import { useQuery } from "@tanstack/react-query";

import { apiGet } from "./client";

// Hand-written for M0. From M2 on, API types are generated from the backend's OpenAPI schema.
export interface HealthResponse {
  status: "ok";
  version: string;
  environment: string;
}

export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => apiGet<HealthResponse>("/health", signal),
  });
}
