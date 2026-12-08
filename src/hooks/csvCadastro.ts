const iniciaFormula = /^[\s]*[=+@-]/;

export function gerarCsv(colunas: readonly string[], linhas: string[][], escapar: (indice: number) => boolean) {
  const dados = linhas.map((linha) => linha.map((valor, indice) => {
    const proteger = escapar(indice) && (iniciaFormula.test(valor) || valor.startsWith("'"));
    const texto = proteger ? "'" + valor : valor;
    return '"' + texto.replace(/"/g, '""') + '"';
  }).join(";"));
  return "\uFEFF" + [colunas.join(";"), ...dados].join("\r\n");
}

export function lerCsv(conteudo: string, colunas: readonly string[], mensagemCabecalho: string, mensagemLimite: string) {
  const csv = conteudo.replace(/^\uFEFF/, "");
  const cabecalho = csv.split(/\r\n|\r|\n/, 1)[0];
  const separador = cabecalho.includes(";") ? ";" : ",";
  const campo = new RegExp(`(?:"((?:[^"]|"")*)"|([^"${separador}\\r\\n]*))(${separador}|\\r\\n|\\r|\\n|$)`, "y");
  const registros: { linha: number; valores: string[] }[] = [];
  let valores: string[] = [];
  let linha = 1;
  let inicioRegistro = 1;
  let temCampoPendente = false;

  while (campo.lastIndex < csv.length || temCampoPendente) {
    const resultado = campo.exec(csv);
    if (!resultado) throw new Error(`Linha ${linha}: campo CSV malformado.`);
    const [trecho, entreAspas, semAspas, fim] = resultado;
    valores.push(entreAspas === undefined ? semAspas : entreAspas.replace(/""/g, '"'));
    linha += (trecho.match(/\r\n|\r|\n/g) ?? []).length;
    temCampoPendente = fim === separador;
    if (!temCampoPendente) {
      if (valores.length > 1 || valores[0].trim()) {
        registros.push({ linha: inicioRegistro, valores });
      }
      valores = [];
      inicioRegistro = linha;
    }
  }

  const cabecalhos = registros.shift()?.valores.map((valor) => valor.trim().toLowerCase());
  if (!cabecalhos || cabecalhos.length !== colunas.length || colunas.some(
    (coluna) => !cabecalhos.includes(coluna.toLowerCase()),
  )) {
    throw new Error(mensagemCabecalho);
  }
  if (!registros.length || registros.length > 500) {
    throw new Error(mensagemLimite);
  }
  return registros.map(({ linha, valores }) => {
    if (valores.length !== colunas.length) {
      throw new Error(`Linha ${linha}: quantidade incorreta de colunas.`);
    }
    const obterTexto = (coluna: string) => {
      const valor = valores[cabecalhos.indexOf(coluna.toLowerCase())];
      const semEscape = valor.slice(1);
      return valor.startsWith("'") && (iniciaFormula.test(semEscape) || semEscape.startsWith("'"))
        ? semEscape : valor;
    };
    return { linha, obterTexto };
  });
}
