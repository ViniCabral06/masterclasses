/* Fotos dos flashcards: reduz no navegador e guarda na conta (/api/fotos). */
(function () {
  'use strict';
  // 2000 px no lado maior: lâmina e raio-X continuam legíveis e a foto fica com poucas centenas de KB.
  const LADO = 2000, MAX_BYTES = 2000000;
  function medidas(w,h,max = LADO) {
    const f = Math.min(1,max/Math.max(w,h));
    return {w:Math.round(w*f),h:Math.round(h*f)};
  }
  function criarFotos(deps = {}) {
    const fetchFn = deps.fetchFn || ((...a) => fetch(...a));
    // Safari não gera WebP pelo canvas: nesse caso vai JPEG.
    function codificar(canvas,qualidade) {
      const gerar = tipo => new Promise(ok => canvas.toBlob(ok,tipo,qualidade));
      return gerar('image/webp').then(b => b?.type === 'image/webp' ? b : gerar('image/jpeg'));
    }
    async function preparar(arquivo) {
      let img;
      try { img = await createImageBitmap(arquivo); }
      catch (_) { throw Error('Não consegui abrir essa imagem. Use JPG, PNG ou WebP.'); }
      for (const [lado,q] of [[LADO,0.88],[1600,0.8],[1200,0.75]]) {
        const {w,h} = medidas(img.width,img.height,lado);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0,0,w,h);
        ctx.drawImage(img,0,0,w,h);
        const blob = await codificar(canvas,q);
        if (blob && blob.size <= MAX_BYTES) return blob;
      }
      throw Error('Foto grande demais, mesmo reduzida.');
    }
    async function enviar(blob) {
      let r;
      try {
        r = await fetchFn('/api/fotos',{method:'POST',credentials:'same-origin',headers:{'content-type':blob.type},body:blob});
      } catch (_) { throw Error('Sem conexão: a foto não foi enviada.'); }
      let corpo = null;
      try { corpo = await r.json(); } catch (_) {}
      if (r.ok && corpo?.url) return corpo.url;
      const e = Error(corpo?.erro || 'Não foi possível enviar a foto.'); e.status = r.status; throw e;
    }
    async function apagar(id) {
      try { return (await fetchFn('/api/fotos/'+id,{method:'DELETE',credentials:'same-origin'})).ok; }
      catch (_) { return false; }
    }
    return {preparar,enviar,apagar};
  }
  if (typeof module === 'object' && module.exports) module.exports = {criarFotos,medidas};
  else window.VGFlashFotos = criarFotos();
})();
