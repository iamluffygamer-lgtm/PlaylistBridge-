(() => {
  const byId = id => document.getElementById(id);
  const root = document.documentElement;
  const theme = matchMedia('(prefers-color-scheme: light)');
  const cache = new Map();
  let artwork, sequence = 0;
  const defaults = ['#4c9287','#657695','#ad965b'];

  async function palette(url) {
    if (!url) return defaults;
    if (cache.has(url)) return cache.get(url);
    try {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.src = url;
      await image.decode();
      const start = performance.now();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 24;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0, 24, 24);
      const pixels = ctx.getImageData(0,0,24,24).data;
      const bins = new Map();
      for (let i=0; i<pixels.length; i+=4) {
        const rgb = [...pixels.slice(i,i+3)];
        if (pixels[i+3]<128 || Math.max(...rgb)-Math.min(...rgb)<25) continue;
        const key = rgb.map(v=>v>>6).join('');
        const bin = bins.get(key) || {rgb,count:0};
        bin.count++;
        bins.set(key,bin);
      }
      const ranked = [...bins.values()].sort((a,b)=>b.count-a.count);
      const colors = defaults.map((fallback,i)=>ranked[i] ? 'rgb('+ranked[i].rgb.join(' ')+')' : fallback);
      if (cache.size>=32) cache.delete(cache.keys().next().value);
      cache.set(url,colors);
      performance.measure('palette',{start});
      return colors;
    } catch { return defaults; }
  }
  async function illuminate() {
    const stamp = ++sequence;
    if (document.hidden) return;
    const colors = byId('atmos').value==='Adaptive' && !byId('eco').checked ? await palette(artwork) : defaults;
    if (stamp===sequence) colors.forEach((color,i)=>root.style.setProperty('--tone'+i,color));
  }
  function apply() {
    const choice = byId('theme').value;
    root.classList.toggle('paper',choice==='Light'||(choice==='System'&&theme.matches));
    const eco = byId('eco').checked;
    root.classList.toggle('opaque',eco||byId('opaque').checked);
    root.classList.toggle('still',eco||byId('still').checked);
    root.classList.toggle('drifting',!eco&&byId('drift').checked&&!document.hidden&&byId('atmos').value==='Adaptive');
    root.style.setProperty('--light',byId('atmos').value==='Off'?0:byId('intensity').value/260);
    root.style.setProperty('--density',100-byId('glass').value+'%');
    illuminate();
  }
  for (const field of document.querySelectorAll('#preferences input,#preferences select')) {
    const prop = field.type==='checkbox'?'checked':'value';
    const key = 'fluid.'+field.id;
    try { field[prop] = JSON.parse(localStorage.getItem(key)) ?? field[prop]; } catch {}
    field.oninput = () => {
      try { localStorage.setItem(key,JSON.stringify(field[prop])); } catch {}
      apply();
    };
  }
  theme.onchange = apply;
  document.addEventListener('visibilitychange',apply);
  document.addEventListener('pb-track',event=>{artwork=event.detail.image; illuminate();});
  apply();
  byId('appearance').onclick = ()=>byId('preferences').showModal();
  const input = byId('songInput');
  function insert(text) {
    input.setRangeText(text,input.selectionStart,input.selectionEnd,'end');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.focus();
  }
  byId('pasteList').onclick = async ()=>{
    try { insert(await navigator.clipboard.readText()); }
    catch { input.focus(); byId('statusMsg').textContent='Paste directly into the song list.'; }
  };
  const filePicker = document.createElement('input');
  filePicker.type = 'file';
  filePicker.accept = '.txt,text/plain';
  byId('importList').onclick = ()=>filePicker.click();
  filePicker.onchange = async ({target})=>{
    const file = target.files[0];
    if (!file) return;
    target.value='';
    try {
      if (file.size>250000) throw Error();
      insert((input.value?'\n':'')+await file.text());
    } catch { byId('statusMsg').textContent='Choose a text file under 250 KB.'; }
  };
  document.querySelectorAll('.example-chip').forEach(chip=>chip.addEventListener('click',()=>chip.closest('details').open=false));
  const full = byId('fullscreen');
  full.hidden = !document.fullscreenEnabled;
  full.onclick = ()=>document.fullscreenElement?document.exitFullscreen():root.requestFullscreen();
  document.onfullscreenchange = ()=>full.textContent=document.fullscreenElement?'Exit full screen':'Full screen';
  const volume = byId('pb-volume');
  byId('listenVolume').oninput = e=>{
    volume.value=e.target.value;
    volume.dispatchEvent(new Event('input'));
  };
  volume.addEventListener('input',()=>byId('listenVolume').value=volume.value);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !byId('pb-expanded').inert) byId('pb-btn-collapse').click();
  });
})();
