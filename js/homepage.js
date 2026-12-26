/* Homepage composition and safe Rules-tab handling. No exam state is changed. */
(function(){
  "use strict";
  var intro=document.getElementById("intro");
  if(!intro)return;
  function compose(){
    if(intro.hidden || intro.querySelector(".home-layout") || !intro.children.length)return;
    var existing=Array.prototype.slice.call(intro.childNodes);
    var layout=document.createElement("div");
    layout.className="home-layout";
    var hero=document.createElement("section");
    hero.className="home-hero";
    hero.innerHTML='<p class="home-kicker">JEE TEST WEB · EXAMINATION PRACTICE</p><h1>Prepare. Practise. Evaluate.</h1><p>A focused environment for JEE-style examinations. Select a paper, work at your own pace within the allotted time, and review your performance after submission.</p>';
    var content=document.createElement("section");
    content.className="home-content";
    content.setAttribute("aria-label","Examination centre");
    existing.forEach(function(node){content.appendChild(node);});
    layout.appendChild(hero);
    layout.appendChild(content);
    intro.appendChild(layout);
  }
  var observer=new MutationObserver(function(){compose();});
  observer.observe(intro,{childList:true});
  compose();

  var rulesLink=document.querySelector("#site-header .rules-link");
  if(rulesLink){
    rulesLink.target="_blank";
    rulesLink.rel="noopener noreferrer";
    rulesLink.addEventListener("click",function(){
      window.__openingRulesTab=true;
      window.setTimeout(function(){window.__openingRulesTab=false;},1800);
    });
  }
  if(typeof window.recordExamDeparture==="function"){
    var original=window.recordExamDeparture;
    window.recordExamDeparture=function(source){
      if(window.__openingRulesTab)return;
      return original(source);
    };
  }
  document.addEventListener("visibilitychange",function(){
    if(document.visibilityState==="visible")window.__openingRulesTab=false;
  });
})();
