export const installation = "12345678-1234-4123-8123-123456789abc";
export const pushStateCache = "localeats-merchant-push-state-v1";

export function authorizedWorkerStorage() {
  return {
    locks: {request: async (_name, work) => work()},
    match: async (_path, {cacheName}) => cacheName === pushStateCache
      ? {json: async () => ({uid: "merchant-a", installation, enabled: true})}
      : undefined,
  };
}
