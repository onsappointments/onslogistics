export default function LinkedText({ children, className }) {
  const text = String(children ?? "");
  // Link both absolute external URLs and internal article paths stored as plain text.
  const linkPattern = /https?:\/\/[^\s<>"']+|\/resources\/[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*\/?(?:\?[^\s<>"']*)?(?:#[^\s<>"']*)?/gi;
  const parts = [];
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = linkPattern.exec(text)) !== null) {
    const rawLink = match[0];
    const trailingPunctuation = rawLink.match(/[.,!?;:]+$/)?.[0] ?? "";
    const href = trailingPunctuation
      ? rawLink.slice(0, -trailingPunctuation.length)
      : rawLink;

    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    if (href) {
      const isExternal = /^https?:\/\//i.test(href);
      parts.push(
        <a
          key={key++}
          href={href}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
          className="text-blue-600 underline underline-offset-2 break-words hover:text-blue-800"
        >
          {href}
        </a>
      );
    }

    if (trailingPunctuation) {
      parts.push(trailingPunctuation);
    }

    lastIndex = match.index + rawLink.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return <span className={className}>{parts}</span>;
}
