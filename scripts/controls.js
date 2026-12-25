module.exports = function controls(spec, esc) {
  return spec.labels
    .map((label, n) => {
      const type =
        spec.controls?.[n] ||
        (n === 0 ? { timeline: "time", split: "number" }[spec.kind] : null);
      const hint = esc(spec.samples[n]);
      if (type === "week")
        return (
          "<fieldset data-week><legend>" +
          label +
          '</legend><input type="hidden" data-field><div></div></fieldset>'
        );
      const field = Array.isArray(type)
        ? "<select data-field>" +
          (spec.kind === "custom"
            ? '<option value="">選択してください</option>'
            : "") +
          type.map((x) => "<option>" + esc(x) + "</option>").join("") +
          "</select>"
        : type && type !== "area"
          ? '<input data-field type="' +
            type +
            '" placeholder="' +
            hint +
            '" maxlength="150" ' +
            (type === "number"
              ? spec.bounds
                ? 'step="any" min="' +
                  spec.bounds[n][0] +
                  '" max="' +
                  spec.bounds[n][1] +
                  '"'
                : 'min="1"'
              : "") +
            ">"
          : '<textarea data-field rows="' +
            (spec.kind === "sleepLog" && n === 0
              ? 7
              : spec.labels.length === 1
                ? 6
                : spec.labels.length > 3
                  ? 3
                  : 4) +
            '" maxlength="3000" placeholder="' +
            hint +
            '"></textarea>';
      return "<label>" + esc(label) + field + "</label>";
    })
    .join("");
};
