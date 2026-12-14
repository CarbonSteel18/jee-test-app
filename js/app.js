/* Application shell: lifecycle, UI state and DOM orchestration. */
/* ---------- Sample test (used when no test.json is found) ----------
   type: "mcq" (one correct), "multi" (one or more correct), "integer"
   ans: mcq = option index (0 = A), multi = array of indexes, integer = number
   q, opts, sol accept HTML (<sub>, <sup>, <img>) and $LaTeX$ for maths. */
var SAMPLE = {
 title: "Sample Test: PCM",
 duration: 180,
 marking: { mcq:{c:4,w:-1}, multi:{c:4,w:-1}, integer:{c:4,w:-1} },
 sections: [
  { name:"Physics", questions:[
   { type:"mcq", q:"A body is thrown vertically upward with a speed of 20 m/s. Taking g = 10 m/s², the maximum height reached is", opts:["10 m","20 m","30 m","40 m"], ans:1, sol:"H = u²/2g = 400/20 = 20 m." },
   { type:"multi", q:"Which of the following are vector quantities?", opts:["Torque","Work","Linear momentum","Pressure"], ans:[0,2], sol:"Torque and linear momentum have direction. Work and pressure are scalars." },
   { type:"integer", q:"A block of mass 2 kg moves with a speed of 3 m/s. Its kinetic energy (in J) is", ans:9, sol:"KE = ½mv² = ½ × 2 × 9 = 9 J." }
  ]},
  { name:"Chemistry", questions:[
   { type:"mcq", q:"The number of moles in 11 g of CO<sub>2</sub> is (molar mass = 44 g/mol)", opts:["0.25","0.5","1","2"], ans:0, sol:"n = 11/44 = 0.25 mol." },
   { type:"multi", q:"In which of the following is the carbon sp² hybridised?", opts:["C<sub>6</sub>H<sub>6</sub>","CH<sub>4</sub>","C<sub>2</sub>H<sub>4</sub>","C<sub>2</sub>H<sub>2</sub>"], ans:[0,2], sol:"Benzene and ethene have sp² carbon. CH<sub>4</sub> is sp³ and C<sub>2</sub>H<sub>2</sub> is sp." },
   { type:"integer", q:"The number of sigma (σ) bonds in C<sub>6</sub>H<sub>6</sub> is", ans:12, sol:"6 C–C σ bonds + 6 C–H σ bonds = 12." }
  ]},
  { name:"Maths", questions:[
   { type:"mcq", q:"The sum of the roots of $x^2 - 5x + 6 = 0$ is", opts:["2","3","5","6"], ans:2, sol:"Sum of roots = −b/a = 5." },
   { type:"multi", q:"Let $z = 1 + i$. Which of the following are true?", opts:["$|z| = \\sqrt{2}$","$\\arg z = \\pi/4$","$z^2 = 2i$","$\\bar{z} = 1 + i$"], ans:[0,1,2], sol:"$z^2 = 1 + 2i + i^2 = 2i$. The conjugate is $1 - i$, so the last option is false." },
   { type:"integer", q:"The value of $1 + 2 + 3 + \\dots + 10$ is", ans:55, sol:"n(n+1)/2 = 10 × 11 / 2 = 55." }
  ]}
 ]
};

/* ---------- State ---------- */
var T, Q = [], A = [], V = [], M = [], cur = 0, running = false, examTimer = null, announcedTimeWarnings = {};
var TYPE = { mcq:"Single correct", multi:"One or more correct", integer:"Numerical answer", matrix:"Matrix match" };
function $(id){ return document.getElementById(id); }
function sign(n){ return n === 0 ? "0" : (n > 0 ? "+" : "−") + Math.abs(n); }
function math(el){ if (typeof renderMathInElement === "function") { try { renderMathInElement(el, { delimiters:[{left:"$",right:"$",display:false}], throwOnError:false }); } catch(e){} } }

/* ---------- Load ---------- */
function esc(v){ return String(v == null ? "" : v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
function showLoadError(title, details){
  $("intro").hidden = false; $("test").hidden = true; $("result").hidden = true;
  $("intro").innerHTML = '<div class="box"><h1>Unable to load paper</h1><p>' + esc(title) + '</p><ul>' + details.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join("") + '</ul><p>No test has been started. Check the paper file and try again.</p></div>';
}
function load(){
  var params = new URLSearchParams(location.search);
  if (!params.has("t")) { init(SAMPLE); return; }
  var p = params.get("t");
  if (p === "") { showLoadError("The paper filename is empty.", ["Remove the empty t parameter or provide a valid paper filename."]); return; }
  if (!/^[\w-]+\.json$/.test(p)) { showLoadError("The paper filename is invalid.", ["Use a filename containing only letters, numbers, underscores or hyphens, ending in .json."]); return; }
  fetch("tests/" + encodeURIComponent(p), { cache:"no-store" })
    .then(function(r){ if (!r.ok) throw new Error("Paper request failed (HTTP " + r.status + ")."); return r.text(); })
    .then(function(raw){
      var paper; try { paper = JSON.parse(raw); } catch (e) { throw new Error("The selected file is not valid JSON."); }
      var result = PaperEngine.parse(paper);
      if (!result.ok) { showLoadError("The paper failed validation.", result.errors.map(function(e){ return e.path + ": " + e.message; })); return; }
      init(result.test, { type:"hosted", name:p, warnings:result.warnings || [], validation:result.validation || null });
    })
    .catch(function(e){ showLoadError(e && e.message ? e.message : "An unexpected loading error occurred.", ["The application did not substitute the sample paper."]); });
}
var assetFallbackInstalled = false;
function installAssetFallback(){
  if (assetFallbackInstalled || !document || !document.addEventListener) return;
  document.addEventListener("error", function(event){
    var img = event.target;
    if (!img || img.tagName !== "IMG" || !img.parentNode) return;
    var fallback = document.createElement("span");
    fallback.className = "asset-fallback";
    fallback.setAttribute("role", "img");
    fallback.setAttribute("aria-label", img.getAttribute("alt") || "Image unavailable");
    fallback.textContent = img.getAttribute("alt") || "Image unavailable";
    img.parentNode.replaceChild(fallback, img);
  }, true);
  assetFallbackInstalled = true;
}
function init(t, source){
  installAssetFallback();
  T = t; Q = []; window.paperSource = source || { type:"sample", name:"Built-in sample" };
  T.sections.forEach(function(s, si){
    s.questions.forEach(function(q, qi){ var o = {}; for (var k in q) o[k] = q[k]; o.s = si; o.n = qi; Q.push(o); });
  });
  renderIntro();
}
function renderIntro(){
  var rows = "";
  ["mcq","multi","integer","matrix"].forEach(function(k){
    var qs = Q.filter(function(q){ return q.type === k; });
    if (qs.length) {
      var schemes = qs.map(function(q){ return q.mk || T.marking[k]; });
      var same = schemes.every(function(m){ return m && m.c === schemes[0].c && m.w === schemes[0].w && (m.p || 0) === (schemes[0].p || 0) && (m.wm || "perOption") === (schemes[0].wm || "perOption"); });
      var detail = same ? sign(schemes[0].c) + " for correct, " + sign(schemes[0].w) + " for wrong" +
        ((schemes[0].p || 0) > 0 ? ", partial +" + schemes[0].p + " per correct selection (" + (schemes[0].wm || "perOption") + " wrong penalty)" : "") : "Question-specific marking applies";
      rows += "<tr><td>" + TYPE[k] + "</td><td>" + detail + ", 0 if not attempted</td></tr>";
    }
  });
  var meta = T.meta || {};
  var details = [meta.exam, meta.year, meta.session, meta.paperNumber].filter(function(x){ return x !== undefined && x !== null && x !== ""; }).map(esc).join(" · ");
  var totalMarks = 0, sectionRows = "";
  T.sections.forEach(function(section){
    var sectionMarks = 0;
    section.questions.forEach(function(q){ var scheme = q.mk || T.marking[q.type]; if (scheme && Number.isFinite(scheme.c)) sectionMarks += scheme.c; });
    totalMarks += sectionMarks;
    sectionRows += "<tr><td>" + esc(section.name) + "</td><td>" + section.questions.length + "</td><td>" + sectionMarks + "</td></tr>";
  });
  var source = window.paperSource || {}, sourceLabel = source.type === "local" ? "Imported locally: " + esc(source.name) : source.type === "hosted" ? "Paper file: " + esc(source.name) : "Built-in sample paper";
  var warningHtml = source.warnings && source.warnings.length ? '<div class="notice"><strong>Preflight warnings</strong><ul class="warning-list">' + source.warnings.map(function(w){ return '<li>' + esc((w.path ? w.path + ": " : "") + (w.message || w)) + '</li>'; }).join("") + '</ul></div>' : "";
  var filePanel = '<div class="box"><h2>Import a paper</h2><p>Select a version-1 JEE paper JSON file. It is validated in this browser and is not uploaded to a server.</p><div class="file-import"><label for="paperFile">Choose JSON paper</label><input id="paperFile" type="file" accept=".json,application/json" onchange="importPaper(this)"></div><div class="import-help">Maximum file size: 5 MiB. Supported assets: HTTPS URLs, embedded supported image data, or <code>assets/</code> paths already hosted with this website. A relative asset path is not read from the folder containing your JSON file.</div></div>';
  var sections = '<div class="box"><h2>Paper preview</h2><div class="muted">' + sourceLabel + '</div><table class="preview-table"><thead><tr><th>Section</th><th>Questions</th><th>Maximum marks</th></tr></thead><tbody>' + sectionRows + '</tbody><tfoot><tr><th>Total</th><th>' + Q.length + '</th><th>' + totalMarks + '</th></tr></tfoot></table><p class="muted">Duration: ' + esc(T.duration) + ' minutes. The test submits automatically when time expires.</p>' + (details ? '<div class="muted">' + details + '</div>' : '') + '</div>';
  $("intro").hidden = false; $("test").hidden = true; $("result").hidden = true;
  $("intro").innerHTML = filePanel + '<div class="box"><h1>' + esc(T.title) + '</h1><div>' + Q.length + ' questions in ' + esc(T.duration) + ' minutes.</div>' + (details ? '<div class="muted">' + details + '</div>' : '') + '</div>' + sections + warningHtml +
    '<div class="box"><h2>Marking</h2><table>' + rows + '</table></div>' +
    '<div class="box"><h2>Question palette</h2><div class="legend"><div><span class="key nv">1</span>Not visited</div><div><span class="key na">2</span>Not answered</div><div><span class="key ans">3</span>Answered</div><div><span class="key mr">4</span>Marked for review</div><div><span class="key amr">5</span>Answered and marked for review</div></div></div>' +
    '<button class="pri" onclick="start()">Start test</button>';
}
function importPaper(input){
  var file = input && input.files && input.files[0];
  if (!file) return;
  PaperImport.readFile(file, function(result){
    if (!result.ok) { showImportError(file.name, result.errors || []); return; }
    init(result.test, { type:"local", name:file.name, warnings:result.warnings || [], validation:result.validation || null });
  });
}
function showImportError(filename, errors){
  $("intro").hidden = false; $("test").hidden = true; $("result").hidden = true;
  var list = (errors || []).map(function(e){ return '<li><strong>' + esc(e.path || "$") + ':</strong> ' + esc(e.message || String(e)) + '</li>'; }).join("");
  $("intro").innerHTML = '<div class="box"><h1>Paper import failed</h1><p>' + esc(filename || "Selected file") + ' could not be imported. No test has been started.</p><ul class="error-list">' + list + '</ul><div class="file-import"><label for="paperRetry">Choose another JSON file</label><input id="paperRetry" type="file" accept=".json,application/json" onchange="importPaper(this)"></div><p class="import-help">Nothing was uploaded or written to the application. Fix the paper file and try again.</p></div>';
}

/* ---------- Test ---------- */
function start(){
  Q.forEach(function(q, i){ A[i] = null; V[i] = false; M[i] = false; });
  cur = 0; V[0] = true; running = true;
  announcedTimeWarnings = {};
  $("intro").hidden = true; $("test").hidden = false; $("result").hidden = true; $("submitError").hidden = true; $("submitError").textContent = ""; $("ttl").textContent = T.title;
  $("pauseBtn").textContent = "Pause"; $("pauseBtn").setAttribute("aria-pressed", "false");
  $("clock").removeAttribute("data-paused");
  examTimer = ExamTimer.create(T.duration * 60000, { onTick: tick, onExpire: finish });
  examTimer.start(); render();
}
function tick(remainingMs){
  var left = Math.max(0, Math.ceil(remainingMs / 1000));
  var h = Math.floor(left / 3600), m = Math.floor(left % 3600 / 60), s = left % 60;
  $("clock").textContent = (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  $("clock").setAttribute("aria-label", "Time remaining: " + h + " hours, " + m + " minutes, " + s + " seconds");
  [600, 300].forEach(function(mark){ if (left <= mark && !announcedTimeWarnings[mark]) {
    announcedTimeWarnings[mark] = true;
    $("timeStatus").textContent = mark === 600 ? "10 minutes remaining." : "5 minutes remaining.";
  }});
}
function toggleTimerPause(){
  if (!running || !examTimer) return;
  if (examTimer.isPaused()) {
    examTimer.resume();
    $("pauseBtn").textContent = "Pause";
    $("pauseBtn").setAttribute("aria-pressed", "false");
    $("clock").setAttribute("data-paused", "false");
    $("timeStatus").textContent = "Timer resumed.";
  } else {
    examTimer.pause();
    $("pauseBtn").textContent = "Resume";
    $("pauseBtn").setAttribute("aria-pressed", "true");
    $("clock").setAttribute("data-paused", "true");
    $("timeStatus").textContent = "Timer paused.";
  }
}
function has(i){ var a = A[i]; if (a === null || a === undefined || a === "") return false; if (Q[i] && Q[i].type === "matrix") return Array.isArray(a) && a.some(function (row) { return Array.isArray(row) && row.length > 0; }); return !(Array.isArray(a) && !a.length); }
function status(i){
  if (!V[i]) return "nv";
  if (M[i]) return has(i) ? "amr" : "mr";
  return has(i) ? "ans" : "na";
}
function render(focusTarget){
  var q = Q[cur], sec = T.sections[q.s], mk = q.mk || T.marking[q.type];
  var tabs = "";
  T.sections.forEach(function(s, si){ var blocked = !canNavigateTo(firstOf(si)); tabs += '<button type="button" data-section-index="' + si + '" aria-label="Go to ' + esc(s.name) + ' section" ' + (si === q.s ? 'aria-current="step" ' : '') + (blocked ? 'disabled ' : '') + 'class="' + (si === q.s ? "on" : "") + '" onclick="go(' + firstOf(si) + ', \'section\')">' + esc(s.name) + '</button>'; });
  $("tabs").innerHTML = tabs;
  $("prevBtn").disabled = cur === 0 || !canNavigateTo(cur - 1);

  var h = '<div class="qh" id="questionHeading" tabindex="-1"><span>' + esc(sec.name) + ', Question ' + (q.n + 1) + '</span><small>' + (TYPE[q.type] || "Question") + ' (' + sign(mk.c) + ', ' + sign(mk.w) + ')</small></div>';
  h += QuestionRenderer.render(q, A[cur]);
  $("qbox").innerHTML = h; $("qbox").scrollTop = 0; math($("qbox"));
  renderPal();
  syncPaletteAccessibility();
  // Replacing navigation markup destroys the previously focused node. Restore
  // focus to a meaningful destination after the new controls exist.
  if (focusTarget === "palette") {
    $("questionHeading").focus();
  } else if (focusTarget === "section") {
    var activeTab = $("tabs").querySelector('[data-section-index="' + q.s + '"]');
    if (activeTab) activeTab.focus();
  }
}
function firstOf(si){ for (var i = 0; i < Q.length; i++) if (Q[i].s === si) return i; return 0; }
function renderPal(){
  var s = Q[cur].s, g = "", cnt = { nv:0, na:0, ans:0, mr:0, amr:0 };
  Q.forEach(function(q, i){ cnt[status(i)]++; if (q.s === s) { var blocked = !canNavigateTo(i); var statusNames = { nv:"Not visited", na:"Not answered", ans:"Answered", mr:"Marked for review", amr:"Answered and marked for review" }; g += '<button type="button" data-question-index="' + i + '" aria-label="Question ' + (q.n + 1) + ': ' + statusNames[status(i)] + '" ' + (i === cur ? 'aria-current="step" ' : '') + (blocked ? 'disabled ' : '') + 'class="' + status(i) + (i === cur ? " cur" : "") + '" onclick="go(' + i + ', \'palette\')">' + (q.n + 1) + '</button>'; } });
  $("pal").innerHTML = '<h2>' + esc(T.sections[s].name) + '</h2><div class="grid">' + g + '</div><div class="legend">' +
    '<div><span class="key ans">' + cnt.ans + '</span>Answered</div><div><span class="key na">' + cnt.na + '</span>Not answered</div>' +
    '<div><span class="key nv">' + cnt.nv + '</span>Not visited</div><div><span class="key mr">' + cnt.mr + '</span>Marked for review</div>' +
    '<div><span class="key amr">' + cnt.amr + '</span>Answered and marked</div></div>';
}
function pickMatrix(row, column){
  var q = Q[cur]; if (q.type !== "matrix") return;
  if (!Array.isArray(A[cur])) A[cur] = q.matrix.left.map(function () { return []; });
  var values = A[cur][row] || [], at = values.indexOf(column);
  if (at >= 0) values.splice(at, 1); else values.push(column);
  A[cur][row] = values.sort(function (a,b) { return a-b; });
  renderPal();
}
function pick(k){
  var q = Q[cur];
  if (q.type === "mcq") A[cur] = k;
  else { var a = A[cur] || [], j = a.indexOf(k); if (j > -1) a.splice(j, 1); else a.push(k); A[cur] = a.slice().sort(); }
  var labels = document.querySelectorAll("#qbox .opt");
  for (var i = 0; i < labels.length; i++) {
    var on = q.type === "mcq" ? A[cur] === i : (A[cur] || []).indexOf(i) > -1;
    labels[i].className = "opt" + (on ? " sel" : "");
  }
  renderPal();
}
function setNum(v){
  var normalized = PaperScoring.normalizeNumericResponse(v);
  if (normalized.empty) {
    A[cur] = null;
    $("numHelp").textContent = "";
  } else if (!normalized.valid) {
    A[cur] = null;
    $("numHelp").textContent = "Not saved. " + normalized.message;
  } else {
    A[cur] = normalized.value;
    if ($("num").value !== normalized.value) $("num").value = normalized.value;
    $("numHelp").textContent = normalized.changed ? "Input normalized to " + normalized.value + "." : "";
  }
  renderPal();
}
function canNavigateTo(i){
  return NavigationPolicy.canNavigate(cur, i, V, Q.map(function (question) { return question.s; }), T.nav);
}
function go(i, focusTarget){
  if (!canNavigateTo(i)) return;
  cur = i; V[i] = true; $("pal").className = ""; render(focusTarget);
}
function saveNext(){ M[cur] = false; next(); }
function markNext(){ M[cur] = true; next(); }
function next(){ if (cur < Q.length - 1) go(cur + 1); else render(); }
function prev(){ if (cur > 0 && !(T.nav && T.nav.revisit === false)) go(cur - 1); }
function clearAns(){ A[cur] = null; M[cur] = false; render(); }
function syncPaletteAccessibility(){
  var mobile = window.matchMedia && window.matchMedia("(max-width: 800px)").matches;
  var open = $("pal").classList.contains("open");
  $("pal").inert = !!(mobile && !open);
  $("palBackdrop").hidden = !(mobile && open);
  $("pbtn").setAttribute("aria-expanded", mobile && open ? "true" : "false");
}
function closePal(){
  $("pal").className = "";
  syncPaletteAccessibility();
  if (window.matchMedia && window.matchMedia("(max-width: 800px)").matches) $("pbtn").focus();
}
function togglePal(){
  var p = $("pal"), opening = !p.classList.contains("open");
  p.className = opening ? "open" : "";
  syncPaletteAccessibility();
  if (opening) {
    var firstQuestion = p.querySelector("button:not([disabled])");
    if (firstQuestion) firstQuestion.focus();
  } else $("pbtn").focus();
}
document.addEventListener("keydown", function(event){
  if (event.key === "Escape" && $("pal").classList.contains("open")) { event.preventDefault(); closePal(); }
});
window.addEventListener("resize", function(){
  if (window.matchMedia && !window.matchMedia("(max-width: 800px)").matches) $("pal").className = "";
  syncPaletteAccessibility();
});

/* ---------- Submit ---------- */
function askSubmit(){
  var a = 0, m = 0;
  Q.forEach(function(q, i){ if (has(i)) a++; if (M[i]) m++; });
  $("mbody").innerHTML = '<h2 id="modalTitle">Submit the test?</h2><p>Answered: ' + a + ' of ' + Q.length + '<br>Not answered: ' + (Q.length - a) + '<br>Marked for review: ' + m + '</p>' +
    '<button id="modalCancel" type="button" onclick="closeSubmitModal()">Go back</button> <button class="danger" type="button" onclick="finish()">Submit</button>';
  $("modal").hidden = false;
  $("modalCancel").focus();
}
function closeSubmitModal(){
  $("modal").hidden = true;
  $("submitBtn").focus();
}
function trapSubmitModalKeydown(event){
  if ($("modal").hidden) return;
  if (event.key === "Escape") { event.preventDefault(); closeSubmitModal(); return; }
  if (event.key !== "Tab") return;
  var controls = $("mbody").querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
  if (!controls.length) { event.preventDefault(); $("mbody").focus(); return; }
  var first = controls[0], last = controls[controls.length - 1];
  if (event.shiftKey && (document.activeElement === first || !$("mbody").contains(document.activeElement))) {
    event.preventDefault(); last.focus();
  } else if (!event.shiftKey && (document.activeElement === last || !$("mbody").contains(document.activeElement))) {
    event.preventDefault(); first.focus();
  }
}
document.addEventListener("keydown", trapSubmitModalKeydown);
function score(i){
  return PaperScoring.evaluateQuestion(Q[i], A[i], T.marking);
}
function plainText(value){
  return String(value == null ? "" : value).replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}
function show(q, a){
  if (a === null || a === undefined || (Array.isArray(a) && !a.length)) return "Not attempted";
  if (q.type === "mcq") return "(" + String.fromCharCode(65 + a) + ")";
  if (q.type === "multi") return a.map(function(k){ return "(" + String.fromCharCode(65 + k) + ")"; }).join(", ");
  if (q.type === "matrix") return a.map(function(row,ri){
    var rowName = plainText(q.matrix.left[ri]) || "Row " + (ri + 1);
    var matches = (row || []).map(function(k){ return String.fromCharCode(65 + k); }).join("+");
    return rowName + " → " + (matches || "Not attempted");
  }).join("; ");
  return a;
}
function finish(){
  if (!running) return;
  var report;
  try {
    report = PaperScoring.evaluatePaper(T.sections, A, T.marking);
  } catch (error) {
    // Preserve the live attempt if scoring encounters malformed or corrupted state.
    // Stop repeated timeout retries; the student can inspect/correct and retry.
    if (examTimer) examTimer.pause();
    $("submitError").textContent = "The result could not be calculated. Your answers are still present in this page. Review the attempt and retry scoring. " + (error && error.message ? error.message : "");
    $("submitError").hidden = false;
    var retry = document.createElement("button");
    retry.type = "button"; retry.className = "pri"; retry.textContent = "Retry scoring"; retry.onclick = finish;
    $("submitError").appendChild(retry);
    return;
  }
  running = false; if (examTimer) examTimer.stop(); examTimer = null;
  $("submitError").hidden = true;
  $("modal").hidden = true; $("test").hidden = true; $("result").hidden = false;
  window.lastTestReport = report;
  var rv = "";
  Q.forEach(function(q, i){
    var r = report.questions[i];
    var label = r.status === "c" ? "Correct" : r.status === "p" ? "Partially correct" : r.status === "w" ? "Wrong" : "Not attempted";
    rv += '<div class="box rv ' + r.status + '"><b>' + esc(T.sections[q.s].name) + ', Question ' + (q.n + 1) + '</b> (' + label + ', ' + (r.marks > 0 ? "+" : r.marks < 0 ? "−" : "") + Math.abs(r.marks) + ')' +
      (q.passage ? '<div class="passage"><b>Passage</b><div>' + q.passage + '</div></div>' : "") +
      (q.assertion ? '<div class="assertion-block"><b>Assertion (A):</b> ' + q.assertion.assertion + '<br><b>Reason (R):</b> ' + q.assertion.reason + '</div>' : "") +
      '<div class="qt" style="margin-top:8px">' + q.q + '</div>' +
      (q.matrix ? '<table class="mt"><tbody>' + q.matrix.left.map(function(v,ri){ return '<tr><th>' + v + '</th><td>' + q.matrix.right.map(function(r,ci){ return (A[i] && A[i][ri] && A[i][ri].indexOf(ci)>=0 ? '<b>' : '') + '(' + String.fromCharCode(65+ci) + ') ' + r + (A[i] && A[i][ri] && A[i][ri].indexOf(ci)>=0 ? '</b>' : ''); }).join('<br>') + '</td></tr>'; }).join('') + '</tbody></table>' : "") +
      (q.opts ? '<div>' + q.opts.map(function(o, k){ return "(" + String.fromCharCode(65 + k) + ") " + o; }).join("<br>") + '</div>' : "") +
      '<p>Your answer: ' + esc(show(q, A[i])) + '<br>Correct answer: ' + esc(show(q, q.ans)) + '</p>' +
      (q.sol ? '<div class="sol"><b>Solution:</b> ' + q.sol + '</div>' : "") + '</div>';
  });
  var rows = report.sections.map(function(o){
    return "<tr><td>" + esc(o.name) + "</td><td>" + o.marks + " / " + o.maxMarks + "</td><td>" + o.correct + "</td><td>" + o.partial + "</td><td>" + o.wrong + "</td><td>" + o.unattempted + "</td></tr>";
  }).join("");
  var subjectRows = report.subjects.map(function(o){
    return "<tr><td>" + esc(o.subject) + "</td><td>" + o.marks + " / " + o.maxMarks + "</td><td>" + o.correct + "</td><td>" + o.partial + "</td><td>" + o.wrong + "</td></tr>";
  }).join("");
  $("result").innerHTML = '<div class="box"><h1>' + esc(T.title) + '</h1><div class="big">' + report.total + ' / ' + report.maxMarks + '</div>' +
    '<div class="muted">Correct: ' + report.counts.correct + ' · Partial: ' + report.counts.partial + ' · Wrong: ' + report.counts.wrong + ' · Unattempted: ' + report.counts.unattempted + '</div></div>' +
    '<div class="box"><h2>Section performance</h2><table><tr><th>Section</th><th>Marks</th><th>Correct</th><th>Partial</th><th>Wrong</th><th>Skipped</th></tr>' + rows + '</table></div>' +
    '<div class="box"><h2>Subject performance</h2><table><tr><th>Subject</th><th>Marks</th><th>Correct</th><th>Partial</th><th>Wrong</th></tr>' + subjectRows + '</table></div>' +
    '<h2>Review</h2>' + rv + '<button class="pri" onclick="location.reload()">Back to start</button>';
  window.scrollTo(0, 0); math($("result"));
}
window.addEventListener("beforeunload", function(e){ if (running) { e.preventDefault(); e.returnValue = ""; } });
load();
