(function(){
  const $=id=>document.getElementById(id);
  function preview(){
    const id=$('mapSelect').value,map=W.Terrain.maps[id];if(!map)return;
    $('mapDesc').textContent=map.desc;
    const c=$('mapPreview'),size=W.Terrain.bounds(id);
    c.getContext('2d').clearRect(0,0,c.width,c.height);
    W.Landscape.paint(c,id,Math.min(c.width/(size.x*2+64),c.height/(size.y*2+64)));
  }
  function init(){
    $('mapSelect').innerHTML=Object.entries(W.Terrain.maps).map(([id,m])=>`<option value="${id}">${m.name}</option>`).join('');
    $('mapSelect').value='meadow';$('mapSelect').onchange=preview;preview();
  }
  W.Maps={init,preview};
})();
