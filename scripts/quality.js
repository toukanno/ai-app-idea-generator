// Only accept the subset of Markdown rendered by the site and note exporter.
function publishable(text) {
  if (typeof text !== "string" || text.length > 10000) return false;
  const features = text
    .split(/^#{2,3} (?:主な)?機能[ \t]*$/m)[1]
    ?.split(/^#{1,3} /m)[0];
  return (
    /^# [^\n]{2,60}\n/.test(text) &&
    (text.match(/^# /gm) || []).length === 1 &&
    /^#{2,3} 概要[ \t]*\n\s*[^#\s]/m.test(text) &&
    (features?.match(/^[-*] \S.+/gm) || []).length >= 3 &&
    (text.match(/[ぁ-ん]/g) || []).length >= 25 &&
    !/[\p{Script=Hangul}\p{Script=Cyrillic}\u202a-\u202e\u0000-\u0008]|<|https?:\/\/|\]\(|```/iu.test(
      text,
    )
  );
}
function titleOf(md) {
  const title = (md.match(/^# (.+)/m)?.[1] || "").replaceAll("*", "").trim();
  return (
    title.match(/「(.+)」$/)?.[1] ||
    title.replace(/^AIアプリのアイデア[:：] */, "")
  );
}
function uniqueIdea(md, previous) {
  const normalize = (s) =>
    s
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\p{P}\p{Z}\s]/gu, "");
  const title = normalize(titleOf(md));
  const summary = (s) => normalize(s.match(/^#{2,3} 概要\s+(.+)/m)?.[1] || "");
  return (
    !!title &&
    !previous.some(
      (item) =>
        normalize(titleOf(item)) === title || summary(item) === summary(md),
    )
  );
}
module.exports = { publishable, uniqueIdea, titleOf };
