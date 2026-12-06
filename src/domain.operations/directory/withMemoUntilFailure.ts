/**
 * .what = wrap an async procedure so concurrent and later calls share its one result, until it fails
 * .why = a read that is costly or must happen once (a directory getter, a mkdir) should run once per
 *        success; a failure must not stick, so the next call runs it again
 * .note = the wrapped promise is returned to every caller as is, so each caller still sees a reject
 */
export const withMemoUntilFailure = <T>(
  logic: () => Promise<T>,
): (() => Promise<T>) => {
  // .note = deliberate mutation: the memo cell is the one in-flight or fulfilled result
  const memo: { result: Promise<T> | null } = { result: null };

  return () => {
    // reuse the in-flight or fulfilled result
    if (memo.result) return memo.result;

    // start one run, shared by every call until it settles
    const result = logic();
    memo.result = result;

    // on failure, clear the memo so the next call runs again
    // .note = no newer run can exist here: only this catch resets the memo, so it still points at `result`
    // .note = not a failhide: `result` itself is returned below, so every caller still sees the reject
    result.catch(() => {
      memo.result = null;
    });
    return result;
  };
};
