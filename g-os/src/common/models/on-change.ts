/** Runs `build` only when what it is made from has changed since the last time: a menu opens as it was, already drawn. */
export function onChange(): (from: unknown, build: () => void) => void {
  let last: string | undefined;
  return (from, build) => {
    const next = JSON.stringify(from);
    if (next === last) return;
    last = next;
    build();
  };
}
