/**
 * Controlador de interface da Calculadora Penal (Versão Web).
 */
(function () {
  "use strict";

  const Core = window.DosimetriaCore;
  const MAX_CRIMES_MATERIAL = 30;

  const state = {
    modoBase: Core.MODO_INTERVALO,
    concursoAtivo: null,
    crimesMaterial: [
      { anos: "", meses: "", dias: "", multa: "" },
      { anos: "", meses: "", dias: "", multa: "" },
    ],
    ultimoResultado: null,
  };

  // Referências DOM
  const els = {
    btnModoIntervalo: document.getElementById("btn-modo-intervalo"),
    btnModoMinima: document.getElementById("btn-modo-minima"),
    boxPenaMaxima: document.getElementById("box-pena-maxima"),

    minAnos: document.getElementById("min-anos"),
    minMeses: document.getElementById("min-meses"),
    minDias: document.getElementById("min-dias"),
    minMulta: document.getElementById("min-multa"),

    maxAnos: document.getElementById("max-anos"),
    maxMeses: document.getElementById("max-meses"),
    maxDias: document.getElementById("max-dias"),
    maxMulta: document.getElementById("max-multa"),

    inputCirc: document.getElementById("input-circ"),
    hintFase1: document.getElementById("hint-fase1"),
    seletorMinimaWrap: document.getElementById("seletor-minima-wrap"),
    comboWrap: document.getElementById("combo-fracao-minima"),
    inputFracaoMinima: document.getElementById("input-fracao-minima"),
    btnComboToggle: document.getElementById("btn-combo-toggle"),
    comboMenu: document.getElementById("combo-menu"),

    inputFase2: document.getElementById("input-fase2"),
    inputFase3: document.getElementById("input-fase3"),

    outFase1Ppl: document.getElementById("out-fase1-ppl"),
    outFase1Multa: document.getElementById("out-fase1-multa"),
    outFase2Ppl: document.getElementById("out-fase2-ppl"),
    outFase2Multa: document.getElementById("out-fase2-multa"),
    outFase2Obs: document.getElementById("out-fase2-obs"),
    outFase3Ppl: document.getElementById("out-fase3-ppl"),
    outFase3Multa: document.getElementById("out-fase3-multa"),
    outFase3Obs: document.getElementById("out-fase3-obs"),

    concursoBtns: Array.from(document.querySelectorAll(".concurso-btn")),
    painelFormalCont: document.getElementById("painel-formal-cont"),
    lblTituloFc: document.getElementById("lbl-titulo-fc"),
    inputFracConcurso: document.getElementById("input-frac-concurso"),
    inputMultasFc: document.getElementById("input-multas-fc"),
    btnMultaIgual: document.getElementById("btn-multa-igual"),
    outFcPpl: document.getElementById("out-fc-ppl"),
    outFcMulta: document.getElementById("out-fc-multa"),

    painelMaterial: document.getElementById("painel-material"),
    inputQtdCrimes: document.getElementById("input-qtd-crimes"),
    btnCopiarCrime1: document.getElementById("btn-copiar-crime1"),
    listaCrimesMaterial: document.getElementById("lista-crimes-material"),

    appFooter: document.getElementById("app-footer"),
    footerReadout: document.getElementById("footer-readout"),
    lblRodapeTitulo: document.getElementById("lbl-rodape-titulo"),
    outRodapePpl: document.getElementById("out-rodape-ppl"),
    outRodapeMulta: document.getElementById("out-rodape-multa"),

    btnExemplo: document.getElementById("btn-exemplo"),
    btnLimpar: document.getElementById("btn-limpar"),
    btnCopiarResumo: document.getElementById("btn-copiar-resumo"),
  };

  function setValido(inputEl, valido) {
    inputEl.classList.toggle("is-invalid", !valido);
  }

  function lerCampoInt(inputEl) {
    const res = Core.parseIntNaoNegativo(inputEl.value);
    setValido(inputEl, res.valido);
    return res.valor;
  }

  function lerCampoFracao(inputEl) {
    const res = Core.parseFracao(inputEl.value);
    setValido(inputEl, res.valido);
    return res.valor;
  }

  function atualizarModoBaseUI() {
    const ehIntervalo = state.modoBase === Core.MODO_INTERVALO;

    els.btnModoIntervalo.classList.toggle("is-active", ehIntervalo);
    els.btnModoIntervalo.setAttribute("aria-checked", String(ehIntervalo));

    els.btnModoMinima.classList.toggle("is-active", !ehIntervalo);
    els.btnModoMinima.setAttribute("aria-checked", String(!ehIntervalo));

    els.boxPenaMaxima.classList.toggle("hidden", !ehIntervalo);
    els.hintFase1.classList.toggle("hidden", !ehIntervalo);
    els.seletorMinimaWrap.classList.toggle("hidden", ehIntervalo);
  }

  function atualizarConcursoUI() {
    for (const btn of els.concursoBtns) {
      const ativo = btn.dataset.concurso === state.concursoAtivo;
      btn.classList.toggle("is-active", ativo);
      btn.setAttribute("aria-pressed", String(ativo));
    }

    els.painelFormalCont.classList.add("hidden");
    els.painelMaterial.classList.add("hidden");
    els.appFooter.classList.remove("is-material-active");

    if (
      state.concursoAtivo === Core.CONCURSO_FORMAL ||
      state.concursoAtivo === Core.CONCURSO_CONTINUIDADE
    ) {
      els.lblTituloFc.textContent =
        state.concursoAtivo === Core.CONCURSO_FORMAL
          ? "Fração de aumento (Concurso Formal)"
          : "Fração de aumento (Continuidade Delitiva)";
      els.painelFormalCont.classList.remove("hidden");
      els.footerReadout.classList.add("hidden");
    } else if (state.concursoAtivo === Core.CONCURSO_MATERIAL) {
      reconstruirPaineisMaterial();
      els.painelMaterial.classList.remove("hidden");
      els.lblRodapeTitulo.textContent = "Pena Total Calculada (soma — Concurso Material)";
      els.footerReadout.classList.remove("hidden");
      els.appFooter.classList.add("is-material-active");
    } else {
      els.lblRodapeTitulo.textContent = "Pena Total Final (sem concurso de crimes)";
      els.footerReadout.classList.remove("hidden");
    }
  }

  function reconstruirPaineisMaterial() {
    const qtd = Math.min(MAX_CRIMES_MATERIAL, Math.max(0, lerCampoInt(els.inputQtdCrimes)));

    while (state.crimesMaterial.length < qtd) {
      state.crimesMaterial.push({ anos: "", meses: "", dias: "", multa: "" });
    }

    els.listaCrimesMaterial.innerHTML = "";
    for (let idx = 0; idx < qtd; idx++) {
      const crime = state.crimesMaterial[idx];
      const box = document.createElement("div");
      box.className = "inner-box";

      const title = document.createElement("div");
      title.className = "inner-title";
      title.textContent = `Crime ${idx + 1}`;
      box.appendChild(title);

      const grid = document.createElement("div");
      grid.className = "grid-4";

      const campos = [
        ["anos", "Anos"],
        ["meses", "Meses"],
        ["dias", "Dias"],
        ["multa", "Multa (dias-multa)"],
      ];

      for (const [chave, rotulo] of campos) {
        const label = document.createElement("label");
        label.className = "field";

        const span = document.createElement("span");
        span.className = "field-label";
        span.textContent = rotulo;

        const inp = document.createElement("input");
        inp.className = "input mat-input";
        inp.type = "text";
        inp.inputMode = "numeric";
        inp.placeholder = "0";
        inp.value = crime[chave] || "";
        inp.dataset.idx = String(idx);
        inp.dataset.field = chave;

        inp.addEventListener("input", (e) => {
          const i = Number(e.target.dataset.idx);
          const f = e.target.dataset.field;
          state.crimesMaterial[i][f] = e.target.value;
          recalcular();
        });

        label.appendChild(span);
        label.appendChild(inp);
        grid.appendChild(label);
      }

      box.appendChild(grid);
      els.listaCrimesMaterial.appendChild(box);
    }
  }

  function lerCrimesMaterial() {
    if (state.concursoAtivo !== Core.CONCURSO_MATERIAL) {
      return [];
    }
    const qtd = Math.min(MAX_CRIMES_MATERIAL, Math.max(0, lerCampoInt(els.inputQtdCrimes)));
    const inputs = els.listaCrimesMaterial.querySelectorAll(".mat-input");
    const linhas = Array.from({ length: qtd }, () => ({ anos: 0, meses: 0, dias: 0, multa: 0 }));

    for (const inp of inputs) {
      const idx = Number(inp.dataset.idx);
      const campo = inp.dataset.field;
      if (idx < qtd) {
        linhas[idx][campo] = lerCampoInt(inp);
      }
    }
    return linhas;
  }

  function recalcular() {
    const penaMinima = {
      anos: lerCampoInt(els.minAnos),
      meses: lerCampoInt(els.minMeses),
      dias: lerCampoInt(els.minDias),
      multa: lerCampoInt(els.minMulta),
    };
    const penaMaxima = {
      anos: lerCampoInt(els.maxAnos),
      meses: lerCampoInt(els.maxMeses),
      dias: lerCampoInt(els.maxDias),
      multa: lerCampoInt(els.maxMulta),
    };

    const circ = lerCampoInt(els.inputCirc);
    const fracaoMinima = lerCampoFracao(els.inputFracaoMinima);
    const fracaoFase2 = lerCampoFracao(els.inputFase2);
    const fracaoFase3 = lerCampoFracao(els.inputFase3);
    const fracaoConcurso = lerCampoFracao(els.inputFracConcurso);

    const somaMultasRes = Core.parseSomaMultas(els.inputMultasFc.value);
    setValido(els.inputMultasFc, somaMultasRes.valido);

    const crimesMaterial = lerCrimesMaterial();

    const res = Core.calcularDosimetria({
      modoBase: state.modoBase,
      penaMinima,
      penaMaxima,
      circunstanciasDesfavoraveis: circ,
      fracaoPenaMinima: fracaoMinima,
      fracaoFase2,
      fracaoFase3,
      tipoConcurso: state.concursoAtivo,
      fracaoConcurso,
      multasAdicionaisConcurso: somaMultasRes.valor,
      crimesMaterial,
    });

    state.ultimoResultado = res;

    els.outFase1Ppl.textContent = Core.formatarPpl(res.penaBase);
    els.outFase1Multa.textContent = Core.formatarMulta(res.penaBase);

    els.outFase2Ppl.textContent = Core.formatarPpl(res.penaIntermediaria);
    els.outFase2Multa.textContent = Core.formatarMulta(res.penaIntermediaria);
    els.outFase2Obs.textContent = res.abaixoDoMinimoFase2 ? "Obs.: abaixo do mínimo cominado" : "";

    els.outFase3Ppl.textContent = Core.formatarPpl(res.penaConcreta);
    els.outFase3Multa.textContent = Core.formatarMulta(res.penaConcreta);
    els.outFase3Obs.textContent = res.abaixoDoMinimoFase3 ? "Obs.: abaixo do mínimo cominado" : "";

    if (
      state.concursoAtivo === Core.CONCURSO_FORMAL ||
      state.concursoAtivo === Core.CONCURSO_CONTINUIDADE
    ) {
      els.outFcPpl.textContent = Core.formatarPpl(res.penaTotal);
      els.outFcMulta.textContent = Core.formatarMulta(res.penaTotal);
    }

    els.outRodapePpl.textContent = Core.formatarPpl(res.penaTotal);
    els.outRodapeMulta.textContent = Core.formatarMulta(res.penaTotal);
  }

  function selecionarModoBase(modo) {
    state.modoBase = modo;
    atualizarModoBaseUI();
    recalcular();
  }

  function alternarConcurso(clicado) {
    state.concursoAtivo = state.concursoAtivo === clicado ? null : clicado;
    atualizarConcursoUI();
    recalcular();
  }

  function fecharComboMenu() {
    els.comboMenu.classList.add("hidden");
    els.btnComboToggle.setAttribute("aria-expanded", "false");
  }

  function copiarConcretaParaCrime1() {
    if (!state.ultimoResultado) {
      return;
    }
    const qtdAtual = Math.min(MAX_CRIMES_MATERIAL, Math.max(0, lerCampoInt(els.inputQtdCrimes)));
    if (qtdAtual < 1) {
      els.inputQtdCrimes.value = "1";
    }
    const pena = state.ultimoResultado.penaConcreta;
    const comp = Core.decomporDias(pena.totalDias);
    state.crimesMaterial[0] = {
      anos: String(comp.anos),
      meses: String(comp.meses),
      dias: String(comp.dias),
      multa: String(pena.multa),
    };
    reconstruirPaineisMaterial();
    recalcular();
  }

  function adicionarMultaIgualFc() {
    if (!state.ultimoResultado) {
      return;
    }
    const multaConcreta = state.ultimoResultado.penaConcreta.multa;
    const atual = els.inputMultasFc.value.trim();
    els.inputMultasFc.value = atual ? `${atual} + ${multaConcreta}` : String(multaConcreta);
    recalcular();
  }

  function preencherExemplo() {
    selecionarModoBase(Core.MODO_INTERVALO);
    els.minAnos.value = "4";
    els.minMeses.value = "";
    els.minDias.value = "";
    els.minMulta.value = "10";

    els.maxAnos.value = "10";
    els.maxMeses.value = "";
    els.maxDias.value = "";
    els.maxMulta.value = "360";

    els.inputCirc.value = "2";
    els.inputFase2.value = "1/6";
    els.inputFase3.value = "1/3";

    state.concursoAtivo = Core.CONCURSO_CONTINUIDADE;
    els.inputFracConcurso.value = "1/6";
    els.inputMultasFc.value = "";
    atualizarConcursoUI();
    recalcular();
    adicionarMultaIgualFc();
  }

  function limparTudo() {
    const todos = [
      els.minAnos, els.minMeses, els.minDias, els.minMulta,
      els.maxAnos, els.maxMeses, els.maxDias, els.maxMulta,
      els.inputCirc, els.inputFase2, els.inputFase3,
      els.inputFracConcurso, els.inputMultasFc,
    ];
    for (const inp of todos) {
      inp.value = "";
      setValido(inp, true);
    }
    els.inputFracaoMinima.value = "1/6";
    setValido(els.inputFracaoMinima, true);

    state.crimesMaterial = [
      { anos: "", meses: "", dias: "", multa: "" },
      { anos: "", meses: "", dias: "", multa: "" },
    ];
    els.inputQtdCrimes.value = "2";
    setValido(els.inputQtdCrimes, true);

    state.concursoAtivo = null;
    atualizarConcursoUI();
    recalcular();
  }

  function copiarTextoClipboard(texto) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(texto).catch(() => copiarViaTextarea(texto));
    }
    copiarViaTextarea(texto);
    return Promise.resolve();
  }

  function copiarViaTextarea(texto) {
    const ta = document.createElement("textarea");
    ta.value = texto;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } finally {
      document.body.removeChild(ta);
    }
  }

  function copiarResumo() {
    const r = state.ultimoResultado;
    if (!r) {
      return;
    }
    const linhas = [
      `Pena-Base: ${Core.formatarCompleta(r.penaBase)}`,
      `Pena Intermediária: ${Core.formatarCompleta(r.penaIntermediaria)}`,
      `Pena Concreta: ${Core.formatarCompleta(r.penaConcreta)}`,
    ];
    if (state.concursoAtivo === Core.CONCURSO_MATERIAL) {
      linhas.push(`Pena Total (Concurso Material): ${Core.formatarCompleta(r.penaTotal)}`);
    } else if (state.concursoAtivo === Core.CONCURSO_FORMAL) {
      linhas.push(`Pena Total (Concurso Formal): ${Core.formatarCompleta(r.penaTotal)}`);
    } else if (state.concursoAtivo === Core.CONCURSO_CONTINUIDADE) {
      linhas.push(`Pena Total (Continuidade Delitiva): ${Core.formatarCompleta(r.penaTotal)}`);
    } else {
      linhas.push(`Pena Total: ${Core.formatarCompleta(r.penaTotal)}`);
    }

    copiarTextoClipboard(linhas.join("\n")).then(() => {
      els.btnCopiarResumo.textContent = "Resumo copiado!";
      window.setTimeout(() => {
        els.btnCopiarResumo.textContent = "Copiar resumo da dosimetria";
      }, 1600);
    });
  }

  // Bindings
  els.btnModoIntervalo.addEventListener("click", () => selecionarModoBase(Core.MODO_INTERVALO));
  els.btnModoMinima.addEventListener("click", () => selecionarModoBase(Core.MODO_MINIMA));

  for (const btn of els.concursoBtns) {
    btn.addEventListener("click", () => alternarConcurso(btn.dataset.concurso));
  }

  const inputsRecalc = [
    els.minAnos, els.minMeses, els.minDias, els.minMulta,
    els.maxAnos, els.maxMeses, els.maxDias, els.maxMulta,
    els.inputCirc, els.inputFracaoMinima, els.inputFase2, els.inputFase3,
    els.inputFracConcurso, els.inputMultasFc,
  ];
  for (const inp of inputsRecalc) {
    inp.addEventListener("input", recalcular);
    inp.addEventListener("blur", recalcular);
  }

  els.inputQtdCrimes.addEventListener("input", () => {
    if (state.concursoAtivo === Core.CONCURSO_MATERIAL) {
      reconstruirPaineisMaterial();
      recalcular();
    }
  });

  // Combobox dropdown
  els.btnComboToggle.addEventListener("click", (e) => {
    e.stopPropagation();
    const aberto = !els.comboMenu.classList.contains("hidden");
    els.comboMenu.classList.toggle("hidden", aberto);
    els.btnComboToggle.setAttribute("aria-expanded", String(!aberto));
  });

  els.comboMenu.querySelectorAll(".combo-option").forEach((opt) => {
    opt.addEventListener("click", () => {
      els.inputFracaoMinima.value = opt.dataset.value;
      fecharComboMenu();
      recalcular();
    });
  });

  document.addEventListener("click", (e) => {
    if (!els.comboWrap.contains(e.target)) {
      fecharComboMenu();
    }
  });

  els.btnMultaIgual.addEventListener("click", adicionarMultaIgualFc);
  els.btnCopiarCrime1.addEventListener("click", copiarConcretaParaCrime1);
  els.btnExemplo.addEventListener("click", preencherExemplo);
  els.btnLimpar.addEventListener("click", limparTudo);
  els.btnCopiarResumo.addEventListener("click", copiarResumo);

  // Inicialização
  atualizarModoBaseUI();
  atualizarConcursoUI();
  recalcular();
})();
