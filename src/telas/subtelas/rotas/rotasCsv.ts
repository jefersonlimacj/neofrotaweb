import { gerarCsv, lerCsv } from "../../../hooks/csvCadastro";

const colunasRota = ["id", "origem", "destino", "tributacao"] as const;
const categorias = ["Sedan", "MiniVan", "Van", "Micro", "Onibus", "Material"] as const;
const camposMonetarios = [
  "valorViagem",
  "valorViagemRepasse",
  "valorHoraParada",
  "valorHoraParadaRepasse",
  "valorDeslocamento",
  "valorDeslocamentoRepasse",
] as const;
const camposCategoria = [...camposMonetarios, "pedagioId"] as const;
const colunas = [
  ...colunasRota,
  ...categorias.flatMap((categoria) => camposCategoria.map((campo) => `${categoria}_${campo}`)),
];

type RotaValorCsv = Partial<Record<typeof camposMonetarios[number], string | number | null>> & {
  categoria: string;
  valorPedagio?: { id: string | number } | null;
};

type RotaCsv = {
  id?: string | null;
  origem: string;
  destino: string;
  tributacao?: string | null;
  rotaValor?: RotaValorCsv[] | null;
};

export function gerarCsvRotas(rotas: RotaCsv[]) {
  const linhas = rotas.map((rota) => {
    const valoresCategoria = categorias.flatMap((categoria) => {
      const valores = rota.rotaValor?.find((valor) => valor.categoria === categoria);
      return [
        ...camposMonetarios.map((campo) => String(valores?.[campo] ?? 0).replace(".", ",")),
        String(valores?.valorPedagio?.id ?? ""),
      ];
    });
    return [...colunasRota.map((coluna) => rota[coluna] ?? ""), ...valoresCategoria];
  });
  return gerarCsv(colunas, linhas, (indice) => indice < colunasRota.length);
}

export function lerCsvRotas(conteudo: string) {
  const ids = new Set<string>();
  return lerCsv(conteudo, colunas,
    "Baixe um novo CSV de rotas e mantenha o cabeçalho com as seis categorias.",
    "O CSV deve conter de 1 a 500 rotas.",
  ).map(({ linha, obterTexto }) => {
    const id = obterTexto("id").trim();
    const origem = obterTexto("origem");
    const destino = obterTexto("destino");
    if (!origem.trim() || !destino.trim()) {
      throw new Error(`Linha ${linha}: preencha origem e destino.`);
    }
    if (id) {
      if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) {
        throw new Error(`Linha ${linha}: ID inválido.`);
      }
      if (ids.has(id)) throw new Error(`Linha ${linha}: ID ${id} repetido.`);
      ids.add(id);
    }
    const rotaValores = categorias.map((categoria) => {
      const monetarios = Object.fromEntries(camposMonetarios.map((campo) => {
        const texto = obterTexto(`${categoria}_${campo}`).trim();
        if (texto && !/^-?\d{1,8}(?:[.,]\d{1,2})?$/.test(texto)) {
          throw new Error(`Linha ${linha}, ${categoria}: valor inválido em ${campo}.`);
        }
        return [campo, texto ? Number(texto.replace(",", ".")) : 0];
      }));
      const pedagioId = obterTexto(`${categoria}_pedagioId`).trim();
      if (pedagioId && (!/^[1-9]\d*$/.test(pedagioId) || Number(pedagioId) > 2147483647)) {
        throw new Error(`Linha ${linha}, ${categoria}: ID de pedágio inválido.`);
      }
      return { categoria, ...monetarios, pedagioId: pedagioId || null };
    });
    return { linha, id: id || null, origem, destino, tributacao: obterTexto("tributacao") || null, rotaValores };
  });
}
