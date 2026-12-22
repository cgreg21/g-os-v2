/** The names that contain the searched text, in any case. */
export function matchingNames(names: readonly string[], search: string): readonly string[] {
    const text = search.trim().toLocaleLowerCase();
    return text ? names.filter(name => name.toLocaleLowerCase().includes(text)) : names;
}
