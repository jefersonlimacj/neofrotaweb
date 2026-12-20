import { Box } from "@mui/material";
import { useTema } from "../hooks/temaContext";

const campos = {
  natureza: "Natureza", tipoCorrida: "Tipo da viagem", status: "Status",
  dataProgramada: "Data", horaProgramada: "Horário",
  motoristaId: "Motorista", carroId: "Veículo",
  empresaClienteId: "Empresa", unidadeClienteId: "Unidade", solicitanteId: "Solicitante",
  rotaId: "Rota", modeloId: "Modelo", origem: "Origem", destino: "Destino",
  valorViagem: "Viagem · cobrança", valorViagemRepasse: "Viagem · repasse",
  valorDeslocamento: "Deslocamento · cobrança", valorDeslocamentoRepasse: "Deslocamento · repasse",
  valorHoraParada: "Hora parada · cobrança", valorHoraParadaRepasse: "Hora parada · repasse",
  valorEstacionamento: "Estacionamento", valorPedagio: "Pedágio", qntTempoParado: "Tempo parado (h)",
  observacao: "Observação do operador",
};

type Campo = keyof typeof campos;
type Vinculo = { id: string | number } | null;
export type VoucherPrevia = {
  id: string | number;
  dataHoraProgramado: string;
  motorista?: Vinculo;
  carro?: Vinculo;
  carroId?: string | number;
  empresaCliente?: Vinculo;
  unidadeCliente?: Vinculo;
  solicitante?: Vinculo;
  rota?: Vinculo;
  modeloFixo?: Vinculo;
  modeloTurno?: Vinculo;
} & Partial<Record<Exclude<Campo, `${string}Id`>, string | number | null>>;

export type Alteracoes = Partial<Record<Campo, { valor: string; texto: string; valorSaida?: string }>>;

function atual(v: VoucherPrevia, campo: Campo) {
  switch (campo) {
    case "dataProgramada":
    case "horaProgramada": {
      const data = new Date(v.dataHoraProgramado);
      if (!Number.isFinite(data.getTime())) return null;
      const iso = data.toISOString();
      return campo === "dataProgramada" ? iso.slice(0, 10) : iso.slice(11, 16);
    }
    case "motoristaId": return v.motorista?.id;
    case "carroId": return v.carroId ?? v.carro?.id;
    case "empresaClienteId": return v.empresaCliente?.id;
    case "unidadeClienteId": return v.unidadeCliente?.id;
    case "solicitanteId": return v.solicitante?.id;
    case "rotaId": return v.rota?.id;
    case "modeloId": return v.natureza === "Fixo" ? v.modeloFixo?.id
      : v.natureza === "Turno" ? v.modeloTurno?.id : undefined;
    default: return v[campo];
  }
}

export function valoresComuns(vouchers: readonly VoucherPrevia[]) {
  const comuns: Partial<Record<Campo, string>> = {};
  if (!vouchers.length) return comuns;
  for (const campo of Object.keys(campos) as Campo[]) {
    const valor = atual(vouchers[0], campo);
    if (valor == null || valor === "") continue;
    const numerico = campo.startsWith("valor") || campo === "qntTempoParado";
    const iguais = vouchers.every(v => {
      const outro = atual(v, campo);
      return outro != null && outro !== "" &&
        (numerico ? Number(outro) === Number(valor) : String(outro) === String(valor));
    });
    if (iguais) comuns[campo] = campo.startsWith("valor")
      ? Number(valor).toFixed(2).replace(".", ",") : String(valor);
  }
  return comuns;
}

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function numeroCampo(valor: string, financeiro: boolean) {
  if (!financeiro) return /^\d+$/.test(valor) && Number(valor) <= 2147483647 ? Number(valor) : NaN;
  if (!/^-?(?:\d+([.,]\d{1,2})?|\d{1,3}(?:\.\d{3})+,\d{1,2})$/.test(valor)) return NaN;
  const numero = Number(valor.includes(",") ? valor.replace(/\./g, "").replace(",", ".") : valor);
  return Math.abs(numero) < 1e8 ? numero : NaN;
}

export function resumir(vouchers: readonly VoucherPrevia[], edicoes: Alteracoes) {
  const dados: Record<string, number | string> = {};
  let erro = "";
  const mantidos: string[] = [];
  const alterados: { nome: string; texto: string; quantidade: number }[] = [];
  const afetados = new Set<VoucherPrevia["id"]>();
  for (const campo of Object.keys(campos) as Campo[]) {
    const edicao = edicoes[campo];
    const nome = campos[campo];
    if (!edicao) {
      mantidos.push(nome);
      continue;
    }
    const { valor } = edicao;
    const financeiro = campo.startsWith("valor");
    const numerico = financeiro || campo === "qntTempoParado";
    const numero = numerico ? numeroCampo(valor, financeiro) : NaN;
    if (numerico && !Number.isFinite(numero) && !erro) {
      erro = financeiro ? "Confira " + nome + ". Use até duas casas decimais."
        : "Informe o tempo parado em horas inteiras, sem valores negativos.";
    }
    let quantidade = 0;
    for (const voucher of vouchers) {
      const anterior = campo === "modeloId" && edicoes.natureza && edicoes.natureza.valor !== voucher.natureza
        ? undefined : atual(voucher, campo);
      const proposto = voucher.tipoCorrida === "Saida" ? edicao.valorSaida ?? valor : valor;
      const igual = anterior != null && (numerico ? Number(anterior) === numero : String(anterior) === proposto);
      if (!igual) {
        quantidade++;
        afetados.add(voucher.id);
      }
    }
    const texto = campo === "dataProgramada" ? valor.split("-").reverse().join("/")
      : financeiro && Number.isFinite(numero) ? moeda.format(numero) : edicao.texto;
    if (quantidade) {
      alterados.push({ nome, texto, quantidade });
      dados[campo] = numerico ? numero : valor;
      if (edicao.valorSaida !== undefined) dados[campo + "Saida"] = edicao.valorSaida;
    } else mantidos.push(nome + " (já igual)");
  }
  return { mantidos, alterados, total: afetados.size, erro, input: { ids: [...afetados], ...dados } };
}

export default function PreviaEdicaoMassa({ vouchers, resumo }: {
  vouchers: readonly VoucherPrevia[];
  resumo: ReturnType<typeof resumir>;
}) {
  const { Cor } = useTema();
  const { mantidos, alterados, total } = resumo;
  return (
    <Box component="aside" aria-label="Prévia da edição em massa" sx={{
      position: "relative", minWidth: 0, minHeight: 0,
      "& h3": { fontSize: 14, color: Cor.primariaTxt },
      "& ul": { listStyle: "none", p: 0, m: 0 },
    }}>
      <Box sx={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column" }}>
        <Box sx={{ p: 2, borderBottom: "1px solid " + Cor.texto2 + "40" }}>
          <Box component="h2" sx={{ fontSize: 18, color: Cor.primariaTxt }}>Prévia das alterações</Box>
          <Box component="p" aria-live="polite" sx={{ fontSize: 13, mt: 0.5 }}>
            {total} de {vouchers.length} {vouchers.length === 1 ? "voucher" : "vouchers"} com mudanças
          </Box>
        </Box>
        <Box tabIndex={0} sx={{ overflowY: "auto", p: 2, fontSize: 13, overflowWrap: "anywhere" }}>
          <h3>O que muda ({alterados.length})</h3>
          {!alterados.length && <Box component="p" sx={{ mt: 1 }}>Nenhum campo alterado.</Box>}
          <ul>{alterados.map(({ nome, texto, quantidade }) => (
            <Box component="li" key={nome} sx={{ mt: 1, p: 1.25, borderRadius: 2,
              bgcolor: Cor.primaria + "12", borderLeft: "3px solid " + Cor.primaria }}>
              <div>{nome}</div>
              <Box component="strong" sx={{ display: "block", my: 0.5, whiteSpace: "pre-wrap" }}>{texto}</Box>
              <small>{quantidade === vouchers.length ? "Toda a seleção" :
                quantidade + (quantidade === 1 ? " muda · " : " mudam · ") + (vouchers.length - quantidade) + " já com esse valor"}</small>
            </Box>
          ))}</ul>
          <Box component="h3" sx={{ mt: 2.5, mb: 1 }}>O que se mantém ({mantidos.length})</Box>
          <Box component="ul" sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {mantidos.map(nome => <Box component="li" key={nome} sx={{
              px: 1, py: 0.5, fontSize: 12, bgcolor: Cor.base2, borderRadius: 2,
              border: "1px solid " + Cor.texto2 + "45",
            }}>{nome}</Box>)}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
