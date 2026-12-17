import {
  DataStrategyFunction,
  DataStrategyResult,
  LoaderFunctionArgs,
  useLoaderData,
} from 'react-router-dom';

import { parseParticipantId } from './urlHelpers';

type LoaderResult = Record<string, unknown>;

type ParticipantLoaderFunction<TResult extends LoaderResult> = (
  participantId: number,
  args: LoaderFunctionArgs
) => TResult;

/**
 * Wraps a route loader so every promise it returns has a rejection handler. Loaders run before
 * their screen renders (e.g. before the auth token is set), so a request can fail before <Await>
 * subscribes; without a handler that is reported as an unhandled rejection. <Await> still
 * receives the rejection.
 */
export function makeLoader<TArgs extends unknown[], TResult extends LoaderResult>(
  loaderFn: (...args: TArgs) => TResult
) {
  return (...args: TArgs): TResult => {
    const result = loaderFn(...args);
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
  loaderFn: ParticipantLoaderFunction<TResult>
) {
  return makeLoader((args: LoaderFunctionArgs) => {
    const participantId = parseParticipantId(args.params.participantId);
    return loaderFn(participantId!, args);
  });
}

type AnyFunction = (...args: never[]) => unknown;

/** The value a loader resolves to, i.e. what useLoaderData() returns for it at runtime. */
type LoaderData<TLoader extends AnyFunction> = Awaited<ReturnType<TLoader>>;

/**
 * Returns the nearest route loader's data typed as that loader's return value.
 * react-router's `useLoaderData<typeof loader>()` types the data as if it were serialized,
 * which breaks model types, but a data router passes loader data through unserialized.
 * After a revalidation (see waitForDataOnRevalidation) a promise may already be replaced by its
 * value; <Await> accepts either.
 */
export function useTypedLoaderData<TLoader extends AnyFunction>() {
  return useLoaderData() as LoaderData<TLoader>;
}

/** Replaces each fulfilled promise in a loader result with its value. Rejected ones are kept. */
async function settleLoaderResult(result: DataStrategyResult): Promise<DataStrategyResult> {
  if (result.type !== 'data' || typeof result.result !== 'object' || result.result === null) {
    return result;
  }
  const entries = await Promise.all(
    Object.entries(result.result).map(async ([key, value]) => {
      if (!(value instanceof Promise)) return [key, value] as const;
      try {
        return [key, await value] as const;
      } catch {
        return [key, value] as const;
      }
    })
  );
  return { ...result, result: Object.fromEntries(entries) };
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
