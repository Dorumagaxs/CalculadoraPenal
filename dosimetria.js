/**
 * Núcleo de cálculo da Calculadora Penal (Dosimetria da Pena) — Versão Web.
 *
 * Espelha exatamente `dosimetria_core.py`:
 * - Convenção: 1 ano = 12 meses = 360 dias (1 mês = 30 dias)
 * - Aritmética racional exata (BigInt) e arredondamento sempre para baixo (art. 11 CP)
 * - Campos vazios equivalem a 0
 */
(function (global) {
  "use strict";

  const DIAS_POR_MES = 30;
  const MESES_POR_ANO = 12;
  const DIAS_POR_ANO = DIAS_POR_MES * MESES_POR_ANO; // 360
  const NUM_CIRCUNSTANCIAS_JUDICIAIS = 8n;

  const MODO_INTERVALO = "intervalo";
  const MODO_MINIMA = "minima";

  const CONCURSO_MATERIAL = "material";
  const CONCURSO_FORMAL = "formal";
  const CONCURSO_CONTINUIDADE = "continuidade";

  const FRACOES_PENA_MINIMA_PADRAO = ["1/8", "1/6", "1/5", "1/4", "1/3"];

  function absBig(n) {
    return n < 0n ? -n : n;
  }

  function gcdBig(a, b) {
    let x = absBig(a);
    let y = absBig(b);
    while (y !== 0n) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x === 0n ? 1n : x;
  }

  function criarFracao(num, den = 1n) {
    if (den === 0n) {
      throw new Error("Denominador zero");
    }
    let n = BigInt(num);
    let d = BigInt(den);
    if (d < 0n) {
      n = -n;
      d = -d;
    }
    const g = gcdBig(n, d);
    return { n: n / g, d: d / g };
  }

  function somarFracoes(a, b) {
    return criarFracao(a.n * b.d + b.n * a.d, a.d * b.d);
  }

  function multiplicarFracoes(a, b) {
    return criarFracao(a.n * b.n, a.d * b.d);
  }

  function dividirFracoes(a, b) {
    if (b.n === 0n) {
      throw new Error("Divisão por zero");
    }
    return criarFracao(a.n * b.d, a.d * b.n);
  }

  /**
   * Floor exato de uma fração (sempre para baixo, em direção a -∞).
   */
  function floorFracao(f) {
    if (f.n >= 0n) {
      return Number(f.n / f.d);
    }
    const q = f.n / f.d;
    const r = f.n % f.d;
    return Number(r === 0n ? q : q - 1n);
  }

  function arredondarParaBaixoNaoNegativo(f) {
    const val = floorFracao(f);
    return val > 0 ? val : 0;
  }

  function parseDecimalParaFracao(str) {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(str)) {
      return null;
    }
    let s = str;
    let sinal = 1n;
    if (s[0] === "-") {
      sinal = -1n;
      s = s.slice(1);
    } else if (s[0] === "+") {
      s = s.slice(1);
    }
    const partes = s.split(".");
    if (partes.length === 1) {
      return criarFracao(sinal * BigInt(partes[0]), 1n);
    }
    const inteiro = partes[0] || "0";
    const frac = partes[1] || "";
    const escala = 10n ** BigInt(frac.length);
    const num = BigInt(inteiro) * escala + BigInt(frac || "0");
    return criarFracao(sinal * num, escala);
  }

  function parseIntNaoNegativo(texto) {
    if (texto === null || texto === undefined) {
      return { valor: 0, valido: true };
    }
    const limpo = String(texto).trim();
    if (!limpo) {
      return { valor: 0, valido: true };
    }
    if (!/^\+?\d+$/.test(limpo)) {
      return { valor: 0, valido: false };
    }
    return { valor: parseInt(limpo, 10), valido: true };
  }

  function parseFracao(texto) {
    if (texto === null || texto === undefined) {
      return { valor: criarFracao(0n), valido: true };
    }
    const limpo = String(texto).trim().replace(/\s+/g, "").replace(/,/g, ".");
    if (!limpo) {
      return { valor: criarFracao(0n), valido: true };
    }

    if (limpo.endsWith("%")) {
      const corpo = limpo.slice(0, -1);
      if (!corpo) {
        return { valor: criarFracao(0n), valido: false };
      }
      const f = parseDecimalParaFracao(corpo);
      if (!f) {
        return { valor: criarFracao(0n), valido: false };
      }
      return { valor: dividirFracoes(f, criarFracao(100n)), valido: true };
    }

    if (limpo.includes("/")) {
      const partes = limpo.split("/");
      if (partes.length !== 2 || !partes[0] || !partes[1]) {
        return { valor: criarFracao(0n), valido: false };
      }
      const num = parseDecimalParaFracao(partes[0]);
      const den = parseDecimalParaFracao(partes[1]);
      if (!num || !den || den.n === 0n) {
        return { valor: criarFracao(0n), valido: false };
      }
      return { valor: dividirFracoes(num, den), valido: true };
    }

    const f = parseDecimalParaFracao(limpo);
    if (!f) {
      return { valor: criarFracao(0n), valido: false };
    }
    return { valor: f, valido: true };
  }

  function parseSomaMultas(texto) {
    if (texto === null || texto === undefined) {
      return { valor: 0, valido: true };
    }
    const limpo = String(texto).trim().replace(/\s+/g, "");
    if (!limpo) {
      return { valor: 0, valido: true };
    }
    const parcelas = limpo.split("+");
    let total = 0;
    for (const parcela of parcelas) {
      if (!parcela) {
        return { valor: 0, valido: false };
      }
      const lower = parcela.toLowerCase();
      if (lower.includes("*") || lower.includes("x")) {
        const sep = parcela.includes("*") ? "*" : (parcela.includes("x") ? "x" : "X");
        const partes = parcela.split(sep);
        if (partes.length !== 2 || !/^\d+$/.test(partes[0]) || !/^\d+$/.test(partes[1])) {
          return { valor: 0, valido: false };
        }
        total += parseInt(partes[0], 10) * parseInt(partes[1], 10);
      } else {
        if (!/^\d+$/.test(parcela)) {
          return { valor: 0, valido: false };
        }
        total += parseInt(parcela, 10);
      }
    }
    return { valor: total, valido: true };
  }

  function criarPenaDeComponentes(anos = 0, meses = 0, dias = 0, multa = 0) {
    const a = Math.max(0, Number(anos) || 0);
    const m = Math.max(0, Number(meses) || 0);
    const d = Math.max(0, Number(dias) || 0);
    const mu = Math.max(0, Number(multa) || 0);
    return {
      totalDias: a * DIAS_POR_ANO + m * DIAS_POR_MES + d,
      multa: mu,
    };
  }

  function decomporDias(totalDias) {
    const safe = Math.max(0, Math.floor(totalDias));
    const anos = Math.floor(safe / DIAS_POR_ANO);
    const resto = safe % DIAS_POR_ANO;
    const meses = Math.floor(resto / DIAS_POR_MES);
    const dias = resto % DIAS_POR_MES;
    return { anos, meses, dias };
  }

  function formatarPpl(pena) {
    const { anos, meses, dias } = decomporDias(pena.totalDias);
    const txtA = anos === 1 ? "ano" : "anos";
    const txtM = meses === 1 ? "mês" : "meses";
    const txtD = dias === 1 ? "dia" : "dias";
    return `${anos} ${txtA}, ${meses} ${txtM}, ${dias} ${txtD}`;
  }

  function formatarMulta(pena) {
    const safe = Math.max(0, Math.floor(pena.multa));
    return `${safe} ${safe === 1 ? "dia-multa" : "dias-multa"}`;
  }

  function formatarCompleta(pena) {
    return `${formatarPpl(pena)} e ${formatarMulta(pena)}`;
  }

  function aplicarFracao(pena, fracao) {
    const fator = somarFracoes(criarFracao(1n), fracao);
    if (fator.n <= 0n) {
      return { totalDias: 0, multa: 0 };
    }
    const novosDias = arredondarParaBaixoNaoNegativo(
      multiplicarFracoes(criarFracao(BigInt(pena.totalDias)), fator)
    );
    const novaMulta = arredondarParaBaixoNaoNegativo(
      multiplicarFracoes(criarFracao(BigInt(pena.multa)), fator)
    );
    return { totalDias: novosDias, multa: novaMulta };
  }

  function calcularPenaBase(modoBase, penaMinima, penaMaxima, circunstancias, fracaoPenaMinima) {
    const circ = BigInt(Math.max(0, circunstancias));
    if (modoBase === MODO_INTERVALO) {
      const deltaDias = BigInt(Math.max(0, penaMaxima.totalDias - penaMinima.totalDias));
      const deltaMulta = BigInt(Math.max(0, penaMaxima.multa - penaMinima.multa));

      const diasFrac = somarFracoes(
        criarFracao(BigInt(penaMinima.totalDias)),
        criarFracao(circ * deltaDias, NUM_CIRCUNSTANCIAS_JUDICIAIS)
      );
      const multaFrac = somarFracoes(
        criarFracao(BigInt(penaMinima.multa)),
        criarFracao(circ * deltaMulta, NUM_CIRCUNSTANCIAS_JUDICIAIS)
      );
      return {
        totalDias: arredondarParaBaixoNaoNegativo(diasFrac),
        multa: arredondarParaBaixoNaoNegativo(multaFrac),
      };
    }

    const fator = somarFracoes(
      criarFracao(1n),
      multiplicarFracoes(criarFracao(circ), fracaoPenaMinima)
    );
    if (fator.n <= 0n) {
      return { totalDias: 0, multa: 0 };
    }
    return {
      totalDias: arredondarParaBaixoNaoNegativo(
        multiplicarFracoes(criarFracao(BigInt(penaMinima.totalDias)), fator)
      ),
      multa: arredondarParaBaixoNaoNegativo(
        multiplicarFracoes(criarFracao(BigInt(penaMinima.multa)), fator)
      ),
    };
  }

  function calcularDosimetria(params) {
    const penaMin = criarPenaDeComponentes(
      params.penaMinima.anos,
      params.penaMinima.meses,
      params.penaMinima.dias,
      params.penaMinima.multa
    );
    const penaMax = criarPenaDeComponentes(
      params.penaMaxima.anos,
      params.penaMaxima.meses,
      params.penaMaxima.dias,
      params.penaMaxima.multa
    );

    const penaBase = calcularPenaBase(
      params.modoBase,
      penaMin,
      penaMax,
      params.circunstanciasDesfavoraveis,
      params.fracaoPenaMinima
    );

    const penaInter = aplicarFracao(penaBase, params.fracaoFase2);
    const penaConcreta = aplicarFracao(penaInter, params.fracaoFase3);

    let penaTotal;
    if (
      params.tipoConcurso === CONCURSO_FORMAL ||
      params.tipoConcurso === CONCURSO_CONTINUIDADE
    ) {
      const fatorPpl = somarFracoes(criarFracao(1n), params.fracaoConcurso);
      const totalDias =
        fatorPpl.n > 0n
          ? arredondarParaBaixoNaoNegativo(
              multiplicarFracoes(criarFracao(BigInt(penaConcreta.totalDias)), fatorPpl)
            )
          : 0;
      const totalMulta = penaConcreta.multa + Math.max(0, params.multasAdicionaisConcurso || 0);
      penaTotal = { totalDias, multa: totalMulta };
    } else if (params.tipoConcurso === CONCURSO_MATERIAL) {
      let totalDias = 0;
      let totalMulta = 0;
      for (const crime of params.crimesMaterial || []) {
        const p = criarPenaDeComponentes(crime.anos, crime.meses, crime.dias, crime.multa);
        totalDias += p.totalDias;
        totalMulta += p.multa;
      }
      penaTotal = { totalDias, multa: totalMulta };
    } else {
      penaTotal = penaConcreta;
    }

    return {
      penaMinima: penaMin,
      penaMaxima: penaMax,
      penaBase,
      penaIntermediaria: penaInter,
      penaConcreta,
      penaTotal,
      abaixoDoMinimoFase2: penaMin.totalDias > 0 && penaInter.totalDias < penaMin.totalDias,
      abaixoDoMinimoFase3: penaMin.totalDias > 0 && penaConcreta.totalDias < penaMin.totalDias,
    };
  }

  const api = {
    MODO_INTERVALO,
    MODO_MINIMA,
    CONCURSO_MATERIAL,
    CONCURSO_FORMAL,
    CONCURSO_CONTINUIDADE,
    FRACOES_PENA_MINIMA_PADRAO,
    criarFracao,
    parseIntNaoNegativo,
    parseFracao,
    parseSomaMultas,
    criarPenaDeComponentes,
    decomporDias,
    formatarPpl,
    formatarMulta,
    formatarCompleta,
    calcularPenaBase,
    calcularDosimetria,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.DosimetriaCore = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
