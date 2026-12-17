import log from "loglevel";
import { createBrowserRouter } from "react-router-dom";

export function revalidateIfLoaderError(router: ReturnType<typeof createBrowserRouter>) {
  /*
    Caution: router.state is marked private in react-router and may change in an upgrade. This
    relies on each loader returning an object whose values are the promises passed to <Await>
    (see makeLoader); values already replaced by their data after a revalidation are skipped.
  */
  const { loaderData } = router.state;
  let hasRevalidated = false;
  Object.entries(loaderData).forEach((kvp) => {
    const loaderReturnValue = kvp[1] as unknown;
    if (!loaderReturnValue) return;
    if (typeof loaderReturnValue !== 'object') return;

    const entries = Object.values(loaderReturnValue);
    entries.forEach((entry: unknown) => {
      if (!(entry instanceof Promise)) return;
      entry.catch((_err) => {
        if (hasRevalidated) return;
        log.info('Revalidating due to new token and errored route');
        hasRevalidated = true;
        router.revalidate().catch(() => {});
      });
    });
  });
}
