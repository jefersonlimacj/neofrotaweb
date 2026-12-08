import { gerarCsv, lerCsv } from "./csvCadastro";

export type NaturezaModeloCsv = "Fixo" | "Turno";
const valores = [
  "valorViagem", "valorViagemRepasse", "valorHoraParada", "valorHoraParadaRepasse",
  "valorDeslocamento", "valorDeslocamentoRepasse",
] as const;
const dadosComuns = [
  "id", "nomeModelo", "ativo", "tributacao", "empresaClienteId", "unidadeClienteId",
  ...valores, "valorPedagio", "passageirosIds",
] as const;
const tipos = ["Entrada", "Saida"] as const;
const colunasConfig = ["origem", "destino", "horario", "motoristaId", "carroId", "dias"] as const;
const colunasTurno = ["origem", "destino", "observacao"] as const;
const dias = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"] as const;

type Id = string | number;
type ConfigModelo = Record<typeof dias[number], boolean> & {
  tipo: string;
  origem: string;
  destino: string;
  horario: string;
  motorista: { id: Id };
  carro: { id: Id };
};

export type ModeloParaCsv = Partial<Record<typeof valores[number], number | string | null>> & {
  id: Id;
  nomeModelo: string;
  ativo: boolean;
  tributacao?: string | null;
  empresaCliente: { id: Id };
  unidadeCliente: { id: Id };
  valorPedagio?: Id | null;
  passageirosFixos?: { passageiroId: Id }[];
  passageirosTurno?: { passageiroId: Id }[];
  configuracoes?: ConfigModelo[];
  origem?: string;
  destino?: string;
  observacao?: string | null;
};

function obterColunas(natureza: NaturezaModeloCsv) {
  return [
    ...dadosComuns,
    ...(natureza === "Fixo"
      ? tipos.flatMap((tipo) => colunasConfig.map((campo) => `${tipo}_${campo}`))
      : colunasTurno),
  ];
}

export function gerarCsvModelos(natureza: NaturezaModeloCsv, modelos: ModeloParaCsv[]) {
  const colunas = obterColunas(natureza);
  const textoLivre = /(?:^nomeModelo$|(?:^|_)(?:origem|destino|observacao)$)/;
  return gerarCsv(colunas, modelos.map((modelo) => {
    const vinculos = natureza === "Fixo" ? modelo.passageirosFixos : modelo.passageirosTurno;
    const comuns = [
      String(modelo.id), modelo.nomeModelo, modelo.ativo ? "sim" : "nao", modelo.tributacao ?? "",
      String(modelo.empresaCliente.id), String(modelo.unidadeCliente.id),
      ...valores.map((campo) => String(modelo[campo] ?? "").replace(".", ",")),
      String(modelo.valorPedagio ?? ""), (vinculos ?? []).map(({ passageiroId }) => passageiroId).join("|"),
    ];
    if (natureza === "Turno") return [...comuns, modelo.origem ?? "", modelo.destino ?? "", modelo.observacao ?? ""];
    return [...comuns, ...tipos.flatMap((tipo) => {
      const config = modelo.configuracoes?.find((item) => item.tipo === tipo);
      if (!config) return colunasConfig.map(() => "");
      return [config.origem, config.destino, config.horario.trim(), String(config.motorista.id),
        String(config.carro.id), dias.filter((dia) => config[dia]).join("|")];
    })];
  }), (indice) => textoLivre.test(colunas[indice]));
}

export function lerCsvModelos(natureza: NaturezaModeloCsv, conteudo: string) {
  const ids = new Set<number>();
  return lerCsv(conteudo, obterColunas(natureza),
    "Use o cabeçalho do CSV baixado nesta lista de modelos.",
    "O CSV deve conter de 1 a 500 modelos.",
  ).map(({ linha, obterTexto }) => {
    const falhar = (mensagem: string): never => { throw new Error(`Linha ${linha}: ${mensagem}`); };
    const texto = (coluna: string) => obterTexto(coluna).trim();
    const idVinculo = (valor: string, campo: string) => {
      if (!/^[1-9]\d{0,18}$/.test(valor) || BigInt(valor) > 9223372036854775807n) {
        falhar(`${campo} inválido.`);
      }
      return valor;
    };
    const inteiro = (valor: string, campo: string) => {
      if (!/^[1-9]\d*$/.test(valor) || Number(valor) > 2147483647) falhar(`${campo} inválido.`);
      return Number(valor);
    };
    const id = texto("id") ? inteiro(texto("id"), "ID") : null;
    if (id !== null) {
      if (ids.has(id)) falhar(`ID ${id} repetido.`);
      ids.add(id);
    }
    const nomeModelo = obterTexto("nomeModelo");
    if (!nomeModelo.trim()) falhar("informe o código do roteiro.");
    const status = texto("ativo").toLowerCase();
    if (status && !["sim", "nao", "não"].includes(status)) falhar("use sim ou nao em ativo.");
    const tributacao = texto("tributacao").toUpperCase();
    if (tributacao && tributacao !== "ICMS" && tributacao !== "ISS") falhar("use ICMS ou ISS em tributacao.");
    const passageirosIds = texto("passageirosIds")
      ? texto("passageirosIds").split("|").map((id) => idVinculo(id.trim(), "ID de passageiro"))
      : [];
    if (new Set(passageirosIds).size !== passageirosIds.length) falhar("há IDs de passageiros repetidos.");
    const comuns = {
      linha, id, nomeModelo, ativo: status !== "nao" && status !== "não", tributacao: tributacao || null,
      empresaClienteId: idVinculo(texto("empresaClienteId"), "ID de cliente"),
      unidadeClienteId: idVinculo(texto("unidadeClienteId"), "ID de unidade"),
      valorPedagio: texto("valorPedagio") ? inteiro(texto("valorPedagio"), "ID de pedágio") : null,
      passageirosIds,
      ...Object.fromEntries(valores.map((campo) => {
        const valor = texto(campo);
        if (valor && !/^-?\d{1,8}(?:[.,]\d{1,2})?$/.test(valor)) falhar(`${campo} inválido.`);
        return [campo, valor ? Number(valor.replace(",", ".")) : null];
      })),
    };

    if (natureza === "Turno") {
      const origem = obterTexto("origem");
      const destino = obterTexto("destino");
      const observacao = obterTexto("observacao");
      if (!origem.trim() || !destino.trim()) falhar("informe origem e destino.");
      if (observacao.length > 255) falhar("a observação deve ter até 255 caracteres.");
      return { ...comuns, origem, destino, observacao: observacao || null };
    }
    const configuracoes = tipos.flatMap((tipo) => {
      const campo = (nome: typeof colunasConfig[number]) => obterTexto(`${tipo}_${nome}`);
      if (colunasConfig.every((nome) => !campo(nome).trim())) return [];
      const horario = campo("horario").trim();
      const origem = campo("origem");
      const destino = campo("destino");
      const diasInformados = campo("dias").toLowerCase().split("|")
        .map((dia) => dia.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(horario) || !origem.trim() || !destino.trim() ||
          diasInformados.some((dia) => !dias.some((valido) => dia === valido))) {
        falhar(`preencha trajeto, horário (HH:mm) e dias válidos de ${tipo}.`);
      }
      return [{
        tipo, origem, destino, horario,
        motoristaId: idVinculo(campo("motoristaId").trim(), `ID do motorista de ${tipo}`),
        carroId: inteiro(campo("carroId").trim(), `ID do veículo de ${tipo}`),
        ...Object.fromEntries(dias.map((dia) => [dia, diasInformados.includes(dia)])),
      }];
    });
    if (!configuracoes.length) falhar("informe uma configuração de Entrada, Saída ou ambas.");
    return { ...comuns, configuracoes };
  });
}
