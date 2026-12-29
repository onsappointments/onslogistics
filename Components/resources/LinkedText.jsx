export default function LinkedText({ children, className }) {
  const text = String(children ?? "");
  const urlPattern = /https?:\\/\\/[^\\s<>"']+/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = urlPattern.exec(text)) !== null) {
    const rawUrl = match[0];
    const trailingPunctuation = rawUrl.match(/[.,!?;:]+$/)?.[0] ?? "";
    const url = trailingPunctuation
      ? rawUrl.slice(0, -trailingPunctuation.length)
      : rawUrl;

    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    if (url) {
      parts.push(
        <a
          key={key++}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 underline underline-offset-2 break-words hover:text-blue-800"
        >
          {url}
        </a>
      );
    }

    if (trailingPunctuation) {
      parts.push(trailingPunctuation);
    }

    lastIndex = match.index + rawUrl.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return <span className={className}>{parts}</span>;
}
