/**
 * Converts news translation placeholders into accessible plain text.
 * Paired placeholders retain localized labels; self-closing placeholders
 * use the configured fallback label.
 */
export function getNewsPlainText(value, links = {}) {
  return value
    .replace(
      /<([a-zA-Z][a-zA-Z0-9]*)\s*\/>/g,
      (_, name) => links[name]?.text ?? "",
    )
    .replace(/<\/?[a-zA-Z][a-zA-Z0-9]*>/g, "");
}
