/* Question Renderer — renders canonical question content; no app state or DOM dependencies. */
(function (root) {
  "use strict";
  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  // Rich text is accepted only after the paper engine's sanitizer. If the renderer
  // is used independently, fall back to text escaping rather than trusting HTML.
  function rich(value, allowedHosts) {
    var text = String(value == null ? "" : value);
    if (root.PaperEngine && typeof root.PaperEngine.sanitizeMarkup === "function")
      return root.PaperEngine.sanitizeMarkup(text, allowedHosts);
    return esc(text);
  }
  function render(q, answer) {
    var html = "";
    if (q.passage) html += '<section class="passage" aria-label="Comprehension passage"><b>Passage</b><div>' + rich(q.passage, q.assetAllowedHosts) + '</div></section>';
    if (q.assertion) {
      var assertionText = typeof q.assertion === "string" ? q.assertion : q.assertion.assertion;
      var reasonText = typeof q.assertion === "string" ? q.reason : q.assertion.reason;
      html += '<section class="assertion-block"><p><b>Assertion (A):</b> ' + rich(assertionText, q.assetAllowedHosts) + '</p><p><b>Reason (R):</b> ' + rich(reasonText, q.assetAllowedHosts) + '</p></section>';
    }
    html += '<div class="qt" id="questionText">' + rich(q.q, q.assetAllowedHosts) + '</div>';
    if (q.type === "matrix") {
      html += '<fieldset class="answer-group" aria-labelledby="questionText"><legend class="sr-only">Answer choices</legend><div class="matrix-wrap"><table class="mt matrix-interactive"><thead><tr><th scope="col">' + rich(q.matrix.leftTitle, q.assetAllowedHosts) + '</th><th scope="col">' + rich(q.matrix.rightTitle, q.assetAllowedHosts) + '</th></tr></thead><tbody>';
      q.matrix.left.forEach(function (left, ri) {
        html += '<tr><th scope="row">' + rich(left, q.assetAllowedHosts) + '</th><td><div class="matrix-choices">';
        q.matrix.right.forEach(function (right, ci) {
          var selected = Array.isArray(answer) && Array.isArray(answer[ri]) && answer[ri].indexOf(ci) >= 0;
          var optionLabel = String.fromCharCode(65 + ci);
          // The checkbox is inside a label containing the complete visible option text.
          // Do not override that accessible name with a generic A/B/C-only aria-label.
          html += '<label class="matrix-choice"><input type="checkbox" ' + (selected ? 'checked ' : '') + 'onchange="pickMatrix(' + ri + ',' + ci + ')"><span><b>(' + optionLabel + ')</b> ' + rich(right, q.assetAllowedHosts) + '</span></label>';
        });
        html += '</div></td></tr>';
      });
      html += '</tbody></table></div></fieldset>';
    } else if (q.type === "integer") {
      html += '<label for="num">Numerical answer</label><input id="num" type="text" inputmode="decimal" autocomplete="off" aria-label="Numerical answer" aria-describedby="numHelp" placeholder="Type your answer" value="' + esc(answer == null ? "" : answer) + '" oninput="setNum(this.value)"><p id="numHelp" class="muted" role="status" aria-live="polite"></p>';
    } else {
      html += '<fieldset class="answer-group" aria-labelledby="questionText"><legend class="sr-only">Answer choices</legend>';
      (q.opts || []).forEach(function (option, index) {
        var selected = q.type === "mcq" ? answer === index : (Array.isArray(answer) && answer.indexOf(index) >= 0);
        var optionLabel = String.fromCharCode(65 + index);
        // The wrapping label supplies the accessible name, including the actual option text.
        html += '<label class="opt' + (selected ? ' sel' : '') + '"><input type="' + (q.type === "mcq" ? 'radio' : 'checkbox') + '" name="o" ' + (selected ? 'checked ' : '') + 'onchange="pick(' + index + ')"><span>(' + optionLabel + ') ' + rich(option, q.assetAllowedHosts) + '</span></label>';
      });
      html += '</fieldset>';
    }
    return html;
  }
  root.QuestionRenderer = { render:render };
  if (typeof module !== "undefined" && module.exports) module.exports = root.QuestionRenderer;
})(typeof globalThis !== "undefined" ? globalThis : this);
