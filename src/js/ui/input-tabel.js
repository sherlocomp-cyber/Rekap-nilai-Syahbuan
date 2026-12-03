(function(){
  var S='.table-wrap table input.score-input',q=0;
  document.addEventListener('focusin',function(e){var t=e.target;if(t&&t.matches&&t.matches(S)){try{t.select();}catch(x){}}});
  document.addEventListener('keydown',function(e){
    var t=e.target;if(!(t&&t.matches&&t.matches(S))||e.isComposing)return;
    var k=e.key,d=(k==='Enter'||k==='ArrowDown')?1:(k==='ArrowUp'?-1:0);if(!d)return;
    var td=t.closest('td'),r=td&&td.parentElement;if(!r)return;
    var ci=td.cellIndex;
    do{r=d>0?r.nextElementSibling:r.previousElementSibling;}while(r&&!(r.cells[ci]&&r.cells[ci].querySelector('input')));
    if(r){e.preventDefault();r.cells[ci].querySelector('input').focus();}
  },true);
  function tune(){q=0;document.querySelectorAll(S+':not([inputmode])').forEach(function(i){i.setAttribute('inputmode','decimal');i.setAttribute('enterkeyhint','next');});}
  new MutationObserver(function(){if(!q)q=requestAnimationFrame(tune);}).observe(document.body,{childList:true,subtree:true});
  tune();
})();
