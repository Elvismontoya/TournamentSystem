/**
 * A component's default classes that give way to the ones it is given: two classes for the same
 * property (`p-5` and `p-0`) don't override each other by their order in className but by their
 * order in the CSS, so a default is left out whenever `extra` already sets that property.
 * Each entry: the classes that set it (as a pattern for a class's name, any variant allowed:
 * `sm:h-12`) and the default to use when none is there.
 */
export function withDefaults(extra: string, defaults: [RegExp, string][]): string {
  const given = extra.split(/\s+/).map((name) => name.split(':').at(-1) ?? name);
  const kept = defaults
    .filter(([pattern]) => !given.some((name) => pattern.test(name)))
    .map(([, classes]) => classes);
  return [...kept, extra].filter(Boolean).join(' ');
}
