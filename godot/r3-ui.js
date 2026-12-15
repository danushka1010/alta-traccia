(() => {
 "use strict";
 window.altaMultiplayer={api:"https://alta-traccia-ride.zestytern16384.chatgpt.site/api"};
 const b=document.getElementById("fullscreen-btn"), note=document.getElementById("fullscreen-note");
 if(!b)return;
 let timer;
 const tip = text => {
   note.textContent=text;note.classList.add('visible');
   clearTimeout(timer);timer=setTimeout(()=>note.classList.remove('visible'),3400);
 };
 const sync = () => {
   const text = document.fullscreenElement ? "Свернуть экран" : "На весь экран";
   b.setAttribute("aria-label",text);
   b.querySelector("span").textContent=text;
   b.title=text+" · F11";
   b.hidden=!!document.pointerLockElement;
 };
 async function toggle(){
   try {
     if(document.fullscreenElement) await document.exitFullscreen();
     else if(document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
     else tip("Нажми F11, чтобы развернуть браузер.");
   } catch {tip("Браузер не разрешил полный экран. Попробуй F11.");}
 }
 b.addEventListener("click",toggle);
 window.addEventListener("keydown",e=>{if(e.key==="F11"&&!e.repeat&&document.fullscreenEnabled){e.preventDefault();toggle();}},{passive:false});
 document.addEventListener("fullscreenchange",sync);document.addEventListener("pointerlockchange",sync);
 sync();
})();
