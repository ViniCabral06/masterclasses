/* Ícones de traço do site (no lugar dos emojis de interface).
   VGIcone(nome, classe?) devolve o SVG em texto; nome desconhecido devolve ''.
   Mesmo desenho do Modo Foco: grade 24×24, traço na cor do texto (estilo em .vg-i, no base.css). */
(function (raiz) {
  var P = {
    embaralha: '<path d="M3 7h3.5c2.2 0 3.6 1.1 4.8 3l1.4 2.2c1.2 1.9 2.6 3 4.8 3H21"/><path d="M3 17h3.5c1.6 0 2.8-.6 3.8-1.7"/><path d="M13.7 8.7c1-1.1 2.2-1.7 3.8-1.7H21"/><path d="m18 4 3 3-3 3"/><path d="m18 14 3 3-3 3"/>',
    desfaz: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    frasco: '<path d="M9 3h6"/><path d="M10 3v6.2L4.8 18.1A2 2 0 0 0 6.5 21h11a2 2 0 0 0 1.7-2.9L14 9.2V3"/><path d="M7.5 15h9"/>',
    lixo: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
    baixa: '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>',
    sobe: '<path d="M12 20V9"/><path d="m7 14 5-5 5 5"/><path d="M5 4h14"/>',
    abre: '<rect x="4.5" y="11" width="15" height="9.5" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 7.7-1.5"/>',
    fecha: '<rect x="4.5" y="11" width="15" height="9.5" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
    livro: '<path d="M12 6.6C10.4 5.3 8.2 4.6 5.4 4.6c-.8 0-1.6.1-2.4.2v13.6c.8-.1 1.6-.2 2.4-.2 2.8 0 5 .7 6.6 2 1.6-1.3 3.8-2 6.6-2 .8 0 1.6.1 2.4.2V4.8c-.8-.1-1.6-.2-2.4-.2-2.8 0-5 .7-6.6 2z"/><path d="M12 6.6v13.6"/>',
    cartas: '<rect x="7" y="3.5" width="12.5" height="16" rx="2"/><path d="M4.5 7v11.5A2 2 0 0 0 6.5 20.5H15"/>',
    alvo: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".9"/>',
    chama: '<path d="M12 21c-3.6 0-6.5-2.6-6.5-6.2 0-3.3 2.3-5.2 3.6-7.6.3 1.6 1.2 2.7 2.2 3.1C11.2 7.4 12.6 4.6 15 3c-.4 2.8.8 4.6 2.1 6.3 1 1.4 1.4 2.7 1.4 4.9C18.5 18.2 15.6 21 12 21z"/>',
    relogio: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.4 1.6M9.5 2.8h5M12 2.8V6"/>',
    lista: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r=".9"/><circle cx="4.8" cy="12" r=".9"/><circle cx="4.8" cy="17.5" r=".9"/>',
    engrenagem: '<path d="M4 7.5h8.5M17.5 7.5H20M4 16.5h2.5M11.5 16.5H20"/><circle cx="15" cy="7.5" r="2.5"/><circle cx="9" cy="16.5" r="2.5"/>',
    busca: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m20 20-4.7-4.7"/>',
    nota: '<path d="M14 3.5H7.2A2.7 2.7 0 0 0 4.5 6.2v11.6a2.7 2.7 0 0 0 2.7 2.7h9.6a2.7 2.7 0 0 0 2.7-2.7V9z"/><path d="M14 3.5V9h5.5M8.5 13h7M8.5 16.5h4.5"/>',
    lapis: '<path d="M15.5 4.5 19.5 8.5 8.5 19.5H4.5v-4z"/><path d="m13.5 6.5 4 4"/>',
    imagem: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m20.5 15.5-4.5-4.5-8.5 8.5"/>',
    estrela: '<path d="m12 3.6 2.6 5.3 5.8.9-4.2 4.1 1 5.8L12 17l-5.2 2.7 1-5.8-4.2-4.1 5.8-.9z"/>',
    raio: '<path d="M13.5 2.5 5 13.5h6.5l-1 8 8.5-11h-6.5z"/>',
    jogo: '<path d="M7.6 5.5h8.8A4.6 4.6 0 0 1 21 10.1v2.3a4.6 4.6 0 0 1-4.6 4.6c-1.7 0-2.5-1.6-4.4-1.6s-2.7 1.6-4.4 1.6A4.6 4.6 0 0 1 3 12.4v-2.3a4.6 4.6 0 0 1 4.6-4.6z"/><path d="M6.5 11h4M8.5 9v4"/><circle cx="15.5" cy="10" r=".8"/><circle cx="17.5" cy="12" r=".8"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    'seta-esq': '<path d="m14.5 6-6 6 6 6"/>',
    'seta-dir': '<path d="m9.5 6 6 6-6 6"/>',
    'olho-fechado': '<path d="M3 3l18 18"/><path d="M10.6 5.2A9.7 9.7 0 0 1 12 5c5 0 8.5 4.5 9.5 7-.4 1-1.2 2.3-2.3 3.5M6.6 6.7C4.6 8 3.2 10 2.5 12c1 2.5 4.5 7 9.5 7 1.6 0 3-.4 4.3-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    calendario: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    tomate: '<path d="M12 7.5c4.7 0 8 2.9 8 6.6 0 3.9-3.6 6.4-8 6.4s-8-2.5-8-6.4c0-3.7 3.3-6.6 8-6.6z"/><path d="M12 7.5V4.5M9 6.2 12 7.5l3-1.3"/>',
    grafico: '<path d="M4 20h16"/><path d="M7 16.5v-5M12 16.5V7M17 16.5v-8"/>',
    lampada: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.3 1.1 2.2h5c0-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
    microscopio: '<path d="M6 20.5h12"/><path d="M9 20.5a6.5 6.5 0 0 1 9-6"/><path d="m10.5 4.5 4 2.3-3.3 5.7-4-2.3z"/><path d="M12.5 3.3l1.7 1"/><path d="M9 14.5h4"/>',
    cerebro: '<path d="M9.5 4.5a3 3 0 0 0-3 3 3 3 0 0 0-2 5.3A3 3 0 0 0 7 17.5a2.5 2.5 0 0 0 5 .5V6.5a2 2 0 0 0-2.5-2z"/><path d="M14.5 4.5a3 3 0 0 1 3 3 3 3 0 0 1 2 5.3 3 3 0 0 1-2.5 4.7 2.5 2.5 0 0 1-5 .5"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    lua: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    marcador: '<path d="M6.5 3.5h11v17L12 16.5l-5.5 4z"/>',
    bandeira: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    repetir: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    aviso: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>',
    trofeu: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20.5h7M10 17h4v3.5h-4z"/>',
    medalha: '<circle cx="12" cy="14.5" r="5.5"/><path d="M9 9.5 6.5 3.5h4l1.5 3.5M15 9.5l2.5-6h-4L12 7"/>',
    tela: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>',
    casa: '<path d="M4 11 12 4l8 7"/><path d="M6.5 9.5V20h11V9.5"/>',
    pincel: '<path d="M14.5 4.5 19.5 9.5 11 18l-5-5z"/><path d="M6 13c-2.5 0-3 2-3 4.5V20h2.5C8 20 10 19.5 11 18"/>',
    pausa: '<path d="M9 5v14M15 5v14"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    sino: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    olho: '<path d="M2.5 12C4 8.5 7.5 5 12 5s8 3.5 9.5 7c-1.5 3.5-5 7-9.5 7s-8-3.5-9.5-7z"/><circle cx="12" cy="12" r="3"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
  };
  function VGIcone(nome, classe) {
    var d = Object.prototype.hasOwnProperty.call(P, nome) ? P[nome] : '';
    if (!d) return '';
    return '<svg class="vg-i' + (classe ? ' ' + classe : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  }
  VGIcone.nomes = Object.keys(P);
  if (typeof module !== 'undefined' && module.exports) module.exports = VGIcone;
  else raiz.VGIcone = VGIcone;
})(typeof window !== 'undefined' ? window : this);
