/* Suppress only the intentional departure caused by opening the Rules page in a new tab. */
(function(){
  "use strict";
  var link=document.querySelector("#site-header .rules-link");
  if(!link)return;
  link.target="_blank";
  link.rel="noopener noreferrer";
  link.addEventListener("click",function(){
    window.__openingRulesTab=true;
    window.setTimeout(function(){window.__openingRulesTab=false;},1800);
  });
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