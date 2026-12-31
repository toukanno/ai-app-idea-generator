// Only accept the subset of Markdown rendered by the site and note exporter.
// Damaged characters, other scripts, and simplified Chinese that a model slipped into Japanese.
const damaged =
  /[\uFFFD\p{Script=Hangul}\p{Script=Cyrillic}\p{Script=Thai}\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Devanagari}\u89C1-\u89D1\u8BA0-\u8C36\u7E9F-\u7F35\u8D1D-\u8D63\u8F66-\u8F9A\u9485-\u9576\u95E8-\u961B\u9875-\u98A7\u9963-\u9995\u9A6C-\u9AA7\u9C7C-\u9CE4\u9E1F-\u9E73们这时对开还进发动应实两单]|[ÃÂã][\u0080-\u00BF]/u;
function publishable(text) {
  if (typeof text !== "string" || text.length > 10000 || damaged.test(text))
    return false;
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
module.exports = { damaged, publishable, uniqueIdea, titleOf };
