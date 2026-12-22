// Revalidate the static app document on a normal navigation. Only a network
// failure uses the existing offline shell; API responses and user data are not cached here.
export async function freshAppShell(
  request: Request,
  network: typeof fetch,
  offline: () => Promise<Response | undefined>,
): Promise<Response> {
  try {
    return await network(request, {cache: "no-cache"});
  } catch (error) {
    const cached = await offline();
    if (cached) return cached;
    throw error;
  }
}

export function isRootAppWorker(worker: ServiceWorker | null | undefined, origin: string): boolean {
  if (!worker) return false;
  try {
    const url = new URL(worker.scriptURL);
    return url.origin === origin && url.pathname === "/sw.js";
  } catch { return false; }
}

// Never interrupt an order or unsaved menu form. Notify only when a replacement
// root app worker takes control, not the first install or a Firebase worker.
export function observeRootUpdate(
  container: Pick<ServiceWorkerContainer, "controller" | "addEventListener" | "removeEventListener">,
  origin: string,
  onUpdate: () => void,
): () => void {
  let previous = container.controller;
  const changed = () => {
    const next = container.controller;
    const replaced = previous && previous !== next && isRootAppWorker(previous, origin) && isRootAppWorker(next, origin);
    previous = next;
    if (replaced) onUpdate();
  };
  container.addEventListener("controllerchange", changed);
  return () => container.removeEventListener("controllerchange", changed);
}
