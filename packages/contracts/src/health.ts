export type HealthResponse = {
  status: "ok";
  service: "api";
  version: string;
};

export function isHealthResponse(value: unknown): value is HealthResponse {
  if (value === null || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    v.status === "ok" &&
    v.service === "api" &&
    typeof v.version === "string"
  );
}
