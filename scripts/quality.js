function publishable(text) {
  return (
    typeof text === "string" &&
    /^# [^\n]{2,60}$/m.test(text) &&
    /^#{2,3} 概要\s+[^#]/m.test(text) &&
    /^#{2,3} (主な)?機能/m.test(text) &&
    (text.match(/^[-*] .+/gm) || []).length >= 3 &&
    (text.match(/[ぁ-ん]/g) || []).length >= 25 &&
    !/[\p{Script=Hangul}\p{Script=Cyrillic}]|<\||```/u.test(text)
  );
}
module.exports = { publishable };
