/* Accessible client-side controls for the DBMS leaderboard preview. */
(function(){
  "use strict";
  // Keep previously shared paper URLs working after the portal became index.html.
  if(new URLSearchParams(window.location.search).has("t")){
    window.location.replace("exam.html"+window.location.search+window.location.hash);
    return;
  }
  var modeButtons=Array.prototype.slice.call(document.querySelectorAll("[data-ranking-mode]"));
  var subject=document.getElementById("ranking-subject");
  var title=document.getElementById("leaderboard-title");
  var description=document.getElementById("leaderboard-description");
  var metric=document.getElementById("metric-heading");
  var empty=document.getElementById("leaderboard-empty");
  var footnote=document.getElementById("leaderboard-footnote");
  var mode="exam";
  var labels={overall:"Overall",physics:"Physics",chemistry:"Chemistry",mathematics:"Mathematics"};
  function render(){
    var scope=subject?subject.value:"overall";
    var subjectName=labels[scope]||"Overall";
    var isPractice=mode==="practice";
    modeButtons.forEach(function(button){
      var active=button.getAttribute("data-ranking-mode")===mode;
      button.classList.toggle("is-active",active);
      button.setAttribute("aria-pressed",active?"true":"false");
    });
    title.textContent=subjectName+" "+(isPractice?"practice":"examination")+" rankings";
    description.textContent=isPractice
      ?"Rankings based on recorded practice activity for "+subjectName.toLowerCase()+"."
      :"Rankings based on eligible, validated examination results for "+subjectName.toLowerCase()+".";
    metric.textContent=isPractice?"Questions solved":"Examination score";
    empty.textContent="No published "+(isPractice?"practice":"examination")+" rankings are available yet. The leaderboard will populate after DBMS integration.";
    footnote.textContent=isPractice
      ?"Practice rankings will count recorded questions successfully solved, not merely opened or attempted. Individual students' private records will remain private."
      :"Examination rankings will use comparable, validated results. Individual students' private performance records will remain private.";
  }
  modeButtons.forEach(function(button){
    button.addEventListener("click",function(){
      mode=button.getAttribute("data-ranking-mode")==="practice"?"practice":"exam";
      render();
    });
  });
  if(subject)subject.addEventListener("change",render);
  render();
})();