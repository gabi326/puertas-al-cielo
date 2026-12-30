/* Cuencos tibetanos: el sonido se genera en el navegador, sin archivos de audio ni licencias.
   Para ajustarlo: VOLUMEN (0 a 1) y PAUSA (segundos entre un cuenco y el siguiente). */
const cuencos = (() => {
  const VOLUMEN = 0.5;
  const PAUSA = [5, 8];
  const NOTAS = [174.6, 261.6, 293.7, 349.2, 392, 440];

  // Cada cuenco suma varios armónicos. Cada uno son dos tonos casi iguales: de ahí sale la ondulación.
  const ARMONICOS = [ // proporción, volumen, segundos que dura, diferencia en Hz
    [1, 1, 26, 0.7],
    [2.72, 0.32, 15, 1.1],
    [5.15, 0.09, 8, 1.7],
    [8.1, 0.02, 3, 2.3]
  ];

  function golpe(ctx, salida, cuando, nota, fuerza) {
    for (const [prop, vol, dura, dif] of ARMONICOS) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, cuando);
      g.gain.exponentialRampToValueAtTime(vol * fuerza, cuando + 0.09 / Math.sqrt(prop));
      g.gain.exponentialRampToValueAtTime(0.0001, cuando + dura);
      g.connect(salida);
      for (const lado of [-1, 1]) {
        const o = ctx.createOscillator();
        o.frequency.value = nota * prop + lado * dif / 2;
        o.connect(g);
        o.start(cuando);
        o.stop(cuando + dura + 0.1);
      }
    }
  }

  // Sala con eco suave
  function sala(ctx, destino) {
    const largo = ctx.sampleRate * 4, eco = ctx.createBuffer(2, largo, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = eco.getChannelData(c);
      let previo = 0;
      for (let i = 0; i < largo; i++) {
        previo += 0.25 * ((Math.random() * 2 - 1) - previo);
        d[i] = previo * Math.pow(1 - i / largo, 3);
      }
    }
    const entrada = ctx.createGain(), conv = ctx.createConvolver(), humedo = ctx.createGain();
    conv.buffer = eco;
    humedo.gain.value = 0.5;
    entrada.connect(destino);
    entrada.connect(conv).connect(humedo).connect(destino);
    return entrada;
  }

  let ctx, volumen, entrada, reloj, corte, sonando = false, ultima = 0;

  function seguir() {
    const i = (ultima + 1 + Math.floor(Math.random() * (NOTAS.length - 1))) % NOTAS.length;
    golpe(ctx, entrada, ctx.currentTime + 0.05, NOTAS[i], 0.13 + Math.random() * 0.05);
    ultima = i;
    reloj = setTimeout(seguir, (PAUSA[0] + Math.random() * (PAUSA[1] - PAUSA[0])) * 1000);
  }

  function nivel(valor, segundos) {
    const t = ctx.currentTime;
    volumen.gain.cancelScheduledValues(t);
    volumen.gain.setTargetAtTime(valor, t, segundos / 3);
  }

  async function prender() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      volumen = ctx.createGain();
      volumen.gain.value = 0;
      volumen.connect(ctx.destination);
      entrada = sala(ctx, volumen);
    }
    clearTimeout(corte);
    clearTimeout(reloj);
    sonando = true;
    await ctx.resume();
    if (!sonando) return;
    nivel(VOLUMEN, 1);
    golpe(ctx, entrada, ctx.currentTime + 0.05, NOTAS[0], 0.17);
    ultima = 0;
    reloj = setTimeout(seguir, 5000);
  }

  function apagar() {
    sonando = false;
    clearTimeout(reloj);
    clearTimeout(corte);
    nivel(0, 1.2);
    corte = setTimeout(() => ctx.suspend(), 2000);
  }

  return { golpe, sala, VOLUMEN, prender, apagar, get sonando() { return sonando; }, get estado() { return ctx ? ctx.state : 'sin iniciar'; } };
})();

{
  const botones = document.querySelectorAll('.sonido');
  const fijo = document.querySelector('.sonido.fijo'), portada = document.querySelector('.hero .sonido');
  let portadaVisible = true;
  const pintar = () => {
    for (const b of botones) {
      b.setAttribute('aria-pressed', cuencos.sonando);
      b.querySelector('span').textContent = cuencos.sonando ? 'Pausar los cuencos' : 'Escuchar cuencos tibetanos';
    }
    // El botón fijo aparece solo si está sonando y el de la portada ya no se ve
    fijo.hidden = !cuencos.sonando || portadaVisible;
  };
  const cambiar = () => { if (cuencos.sonando) cuencos.apagar(); else cuencos.prender(); pintar(); };
  for (const b of botones) { b.addEventListener('click', cambiar); }
  portada.hidden = false;
  new IntersectionObserver(([e]) => { portadaVisible = e.isIntersecting; pintar(); }, { rootMargin: '-68px 0px 0px' }).observe(portada);
  // Si la persona cambia de pestaña o abre WhatsApp, el sonido se apaga
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && cuencos.sonando) { cuencos.apagar(); pintar(); }
  });
}
