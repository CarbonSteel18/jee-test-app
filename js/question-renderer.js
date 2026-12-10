/* Question Renderer — renders canonical question content; no app state or DOM dependencies. */
(function (root) {
  "use strict";
  function esc(value) {
    return String(value == null ? "" : value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  }
  function render(q, answer) {
    var html = "";
    if (q.passage) html += '<section class="passage" aria-label="Comprehension passage"><b>Passage</b><div>' + q.passage + '</div></section>';
    if (q.assertion) html += '<section class="assertion-block"><p><b>Assertion (A):</b> ' + q.assertion.assertion + '</p><p><b>Reason (R):</b> ' + q.assertion.reason + '</p></section>';
    html += '<div class="qt">' + q.q + '</div>';
    if (q.type === "matrix") {
      html += '<div class="matrix-wrap"><table class="mt matrix-interactive"><thead><tr><th>' + esc(q.matrix.leftTitle) + '</th><th>' + esc(q.matrix.rightTitle) + '</th></tr></thead><tbody>';
      q.matrix.left.forEach(function (left, ri) {
        html += '<tr><th scope="row">' + left + '</th><td><div class="matrix-choices">';
        q.matrix.right.forEach(function (right, ci) {
          var selected = Array.isArray(answer) && Array.isArray(answer[ri]) && answer[ri].indexOf(ci) >= 0;
          html += '<label class="matrix-choice"><input type="checkbox" ' + (selected ? 'checked ' : '') + 'aria-label="Match row ' + esc(String.fromCharCode(65 + ri)) + ' with option ' + esc(String.fromCharCode(65 + ci)) + '" onchange="pickMatrix(' + ri + ',' + ci + ')"><span><b>(' + String.fromCharCode(65 + ci) + ')</b> ' + right + '</span></label>';
        });
        html += '</div></td></tr>';
      });
      html += '</tbody></table></div>';
    } else if (q.type === "integer") {
      html += '<input id="num" type="text" inputmode="decimal" autocomplete="off" aria-label="Numerical answer" placeholder="Type your answer" value="' + esc(answer == null ? "" : answer) + '" oninput="setNum(this.value)">';
    } else {
      (q.opts || []).forEach(function (option, index) {
        var selected = q.type === "mcq" ? answer === index : (Array.isArray(answer) && answer.indexOf(index) >= 0);
        html += '<label class="opt' + (selected ? ' sel' : '') + '"><input type="' + (q.type === "mcq" ? 'radio' : 'checkbox') + '" name="o" aria-label="Option ' + String.fromCharCode(65 + index) + '" ' + (selected ? 'checked ' : '') + 'onchange="pick(' + index + ')"><span>(' + String.fromCharCode(65 + index) + ') ' + option + '</span></label>';
      });
    }
    return html;
  }
  root.QuestionRenderer = { render:render };
  if (typeof module !== "undefined" && module.exports) module.exports = root.QuestionRenderer;
})(typeof globalThis !== "undefined" ? globalThis : this);
