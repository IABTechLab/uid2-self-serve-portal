import {
  DataStrategyFunction,
  DataStrategyResult,
  LoaderFunctionArgs,
  useLoaderData,
} from 'react-router-dom';

import { parseParticipantId } from './urlHelpers';

type LoaderResult = Record<string, unknown>;

/**
 * Wraps a route loader so every promise it returns has a rejection handler. Loaders run before
 * their screen renders (e.g. before the auth token is set), so a request can fail before <Await>
 * subscribes; without a handler that is reported as an unhandled rejection. <Await> still
 * receives the rejection.
 */
export function makeLoader<TResult extends LoaderResult>(
  loaderFn: (args: LoaderFunctionArgs) => TResult
) {
  return (args: LoaderFunctionArgs): TResult => {
    const result = loaderFn(args);
    Object.values(result).forEach((value) => {
      if (value instanceof Promise) value.catch(() => {});
    });
    return result;
  };
}

/**
 * Makes a loader that is enriched with the participantId from the URL
 */
export function makeParticipantLoader<TResult extends LoaderResult>(
  loaderFn: (participantId: number, args: LoaderFunctionArgs) => TResult
) {
  return makeLoader((args) => loaderFn(parseParticipantId(args.params.participantId)!, args));
}

/** Loader data at runtime: a promise field may already hold its value (see below). */
type LoaderData<TResult extends LoaderResult> = {
  [K in keyof TResult]: TResult[K] extends Promise<infer T> ? T | Promise<T> : TResult[K];
};

/**
 * Returns the nearest route loader's data typed from that loader's return value.
 * react-router's `useLoaderData<typeof loader>()` types the data as if it were serialized,
 * which breaks model types, but a data router passes loader data through unserialized.
 * Each promise field is typed `T | Promise<T>`: pass it to <Await>, which accepts either.
 */
export function useTypedLoaderData<TLoader extends (args: LoaderFunctionArgs) => LoaderResult>() {
  return useLoaderData() as LoaderData<ReturnType<TLoader>>;
}

const isPlainObject = (value: unknown): value is LoaderResult =>
  typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;

/**
 * Replaces each fulfilled promise in a loader's plain-object result with its value; rejected
 * promises are kept. Any other result (e.g. a redirect Response or an array) is returned as is.
 */
async function settleLoaderResult(result: DataStrategyResult): Promise<DataStrategyResult> {
  if (result.type !== 'data' || !isPlainObject(result.result)) return result;
  const entries = Object.entries(result.result);
  const settled = await Promise.allSettled(entries.map(([, value]) => value));
  const data = entries.map(([key, value], i) => {
    const outcome = settled[i];
    return [key, outcome.status === 'fulfilled' ? outcome.value : value];
  });
  return { ...result, result: Object.fromEntries(data) };
}

/**
 * Router data strategy. Loaders return their data as unawaited promises so a screen can render
 * while its data loads. When the screen on display is revalidated (same URL, e.g. after a save or
 * when a new auth token arrives), this waits for that data before the router commits it, so the
 * current content stays visible instead of being replaced by Suspense fallbacks. Navigations,
 * including switching participant, are unaffected.
 */
export const waitForDataOnRevalidation: DataStrategyFunction = async ({ matches }) => {
  const matchesToLoad = matches.filter((match) => match.shouldCallHandler());
  const results = await Promise.all(
    matchesToLoad.map(async (match) => {
      const result = await match.resolve();
      const revalidation = match.shouldRevalidateArgs;
      const isSameScreen =
        !!revalidation && revalidation.currentUrl.pathname === revalidation.nextUrl.pathname;
      return isSameScreen ? settleLoaderResult(result) : result;
    })
  );
  return Object.fromEntries(matchesToLoad.map((match, i) => [match.route.id, results[i]]));
};
