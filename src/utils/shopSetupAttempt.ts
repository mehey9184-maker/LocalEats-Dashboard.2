/** One wizard instance, one upload for its unchanged selected file.
 * Every explicit attempt verifies the mapping BEFORE sending a create.
 * No automatic retries, durable image URL, or cross-session replay. */
type SetupServices<T> = {
  current: () => boolean;
  verify: () => Promise<T | null>;
  upload: () => Promise<string>;
  create: (url: string) => Promise<T>;
};

export function createShopSetupAttempt() {
  let busy = false;
  let uploaded: { file: Blob; url: string } | null = null;
  return {
    get busy() { return busy; },
    clearPhoto() { uploaded = null; },
    async run<T>(file: Blob, services: SetupServices<T>): Promise<T | null> {
      if (busy) return null;
      busy = true;
      const check = () => {
        if (!services.current()) throw Error("Your session changed. Sign in to verify your shop.");
      };
      try {
        check();
        const existing = await services.verify();
        check();
        if (existing) return existing;
        if (uploaded?.file !== file) {
          const url = await services.upload();
          check();
          uploaded = { file, url };
        }
        const shop = await services.create(uploaded.url);
        check();
        return shop;
      } finally {
        busy = false;
      }
    },
  };
}
