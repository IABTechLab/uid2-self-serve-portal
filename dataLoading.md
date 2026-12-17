# Screen-level data loading

We've settled on React Suspense combined with the `Await` component from React Router as our preferred way of loading data for each screen. In general, data should then be passed in to components using props. This lets us start the data loading process as early as possible and render different parts of a page as soon as the needed data is available.

## Example

Look at [manageParticipants.tsx](./src/web/screens/manageParticipants.tsx) for an example showing:

- Nested suspense/await components.
- Full type safety.
- Components which need to await multiple promises.

Look at [home.tsx](src/web/screens/home.tsx) for an example showing:

- Customized error handling.
- Multi-stage async loader (i.e. you need to await one promise before you start a second fetch).

## Using the pattern

1. Create a loader using `makeLoader` from [loaderHelpers.ts](./src/web/utils/loaderHelpers.ts), or `makeParticipantLoader` if the calls you are making require a participantId parameter.
   - The loader should set up needed promises and return a plain object with the Promises stored on descriptively-named keys. Don't await the promises in the loader!
   - If you need to await a promise to get an intermediate value, either use a separate async function that returns a promise (e.g. `getSharingCounts` in [home.tsx](src/web/screens/home.tsx)) (preferred) or `.then(...)` (OK for simple/short continuations).
   - If a component needs several promises at once, combine them in the loader with `resolveAll` from [resolveAll.ts](./src/web/utils/resolveAll.ts) and return the combined promise on its own key (see the loader in [apiKeyManagement.tsx](./src/web/screens/apiKeyManagement.tsx)).
2. Call the hook from your screen-level component: `const data = useTypedLoaderData<typeof loader>();` (also from loaderHelpers.ts).
3. Wrap parts of your component tree that need async-loaded data in `<Suspense>` components, and provide a fallback loading indicator.
   - `<Suspense fallback={<Loading />}>`
4. Inside that, use the `Await` component from `react-router-dom`.
   - Provide the loader data field you need to wait for in the `resolve` prop.
   - As the child of `Await`, provide an arrow function that receives the resolved value.
5. (Optional) Provide a custom error element so errors only affect part of the screen, not the whole screen.
   - Normally, a loader error means the screen won't render - the nearest error boundary will be used.
   - See [home.tsx](src/web/screens/home.tsx) for an example of allowing part of the page to work even if some of the loader promises fail.
6. (Optional) Use the `revalidator` to trigger reloading the data when you change it: `const reloader = useRevalidator();` at the top of your component, and `await reloader.revalidate();` after you've saved changes.
   - Don't forget to await your save, otherwise the revalidator might reload data before your action has saved it!
   - While the data reloads, the screen keeps showing the current content and switches to the new data once it has all arrived (see `waitForDataOnRevalidation` in loaderHelpers.ts).
   - React Router can work out when to revalidate without being told, but that relies on us using the React Router form methods. We might be able to get this to work with React Hook Form but haven't looked into it yet.

## Common issues

1. Make sure you're using `makeLoader` or `makeParticipantLoader` to create your loader function. They mark the returned promises as handled, so a request that fails before its screen renders (e.g. before the auth token is set) isn't reported as an unhandled rejection.
2. Use `useTypedLoaderData` rather than `useLoaderData` from `react-router-dom`, which types loader data as if it were serialized and breaks model types.
3. Don't create the promise for `Await` during render (e.g. calling `resolveAll(...)` inside the component). Each render would create a new pending promise and the screen would keep suspending. Create it in the loader instead.
4. Only pass loader data fields to `Await` (or other code that accepts a value or a promise). After a revalidation a field may already hold its value rather than a promise, and it is typed `T | Promise<T>` to reflect that.
5. Make sure your `Await` child function returns a single React child. If you have multiple top-level components to return, wrap them in a fragment: `<><div /><div /></>`.
6. You shouldn't need to provide explicit types anywhere. As long as you provide the right generic parameter to `useTypedLoaderData`, everything (including the type of the arrow function inside `Await`) should be inferred.
