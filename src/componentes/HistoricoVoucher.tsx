import { gql, useQuery } from "@apollo/client";
import { Box, Button, Dialog, DialogContent, DialogTitle } from "@mui/material";
import { useTema } from "../hooks/temaContext";

const HISTORICO = gql`
  query HistoricoVoucher($voucherId: Int!, $antes: ID) {
    historicoVoucher(voucherId: $voucherId, antes: $antes) {
      id instante transacao acao passageiroId perfil autorId autorNome origem tela ip
      alteracoes { campo antes depois }
    }
  }
`;

type Evento = {
  id: string; instante: string; transacao: string; acao: string; passageiroId?: string;
  perfil: string; autorId?: string; autorNome?: string; origem: string; tela?: string; ip?: string;
  alteracoes: { campo: string; antes: string | null; depois: string | null }[];
};
const telas: Record<string, string> = {
  Relatorios: "Relatórios", Edicao: "Editar voucher", PortalCliente: "Portal do cliente",
  AppMotorista: "App do motorista", AppOperadora: "App da operadora", Web: "Web da operadora",
};
const nomes: Record<string, string> = {
  observacao: "Observação", observacao_motorista: "Observação do motorista", validador: "Validador",
  validacao_cliente: "Validação do cliente", data_hora_programado: "Programação",
  data_hora_criacao: "Criação", data_hora_conclusao: "Conclusão", data_hora_validacao: "Validação",
  horario_embarque_real: "Horário de embarque", status_presenca: "Presença", tipo_corrida: "Tipo da viagem",
  qnt_tempo_parado: "Tempo parado", valor_pedagio: "Pedágio", carro_id: "Veículo", admin_usuario_id: "Operador",
};
const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const horario = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "medium", timeZone: "America/Bahia",
});
function formatar(campo: string, valor: string | null) {
  if (valor === null || valor === "") return "—";
  if (campo.startsWith("valor_") || campo === "rateio") return reais.format(Number(valor));
  if (campo === "validacao_cliente") return valor === "true" ? "Sim" : "Não";
  if (campo.startsWith("data_hora_") || campo === "horario_embarque_real")
    return valor.slice(0, 10).split("-").reverse().join("/") + " " + valor.slice(11, 19);
  return valor;
}

export default function HistoricoVoucher({ voucherId, fechar }: { voucherId: number; fechar: () => void }) {
  const { Cor } = useTema();
  const token = localStorage.getItem("token");
  const { data, error, loading, refetch, fetchMore } = useQuery<{ historicoVoucher: Evento[] }>(HISTORICO, {
    variables: { voucherId }, fetchPolicy: "no-cache", notifyOnNetworkStatusChange: true,
    context: { headers: { authorization: token ? "Bearer " + token : "" }, queryDeduplication: false },
  });
  const eventos = data?.historicoVoucher ?? [];
  const mais = () => fetchMore({
    variables: { antes: eventos[eventos.length - 1].id },
    updateQuery: (anterior, { fetchMoreResult }) => ({
      historicoVoucher: [...anterior.historicoVoucher, ...fetchMoreResult.historicoVoucher],
    }),
  }).catch(() => window.alert("Não foi possível carregar os registros anteriores."));
  return <Dialog open onClose={fechar} fullWidth maxWidth="sm" aria-labelledby="titulo-historico"
    sx={{ "& .MuiDialog-paper": { bgcolor: Cor.base, color: Cor.texto1, borderRadius: 4 } }}>
    <DialogTitle id="titulo-historico" sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      Histórico do voucher #{voucherId}
      <Button onClick={fechar} sx={{ color: Cor.primariaTxt }}>Fechar</Button>
    </DialogTitle>
    <DialogContent>
      <Box sx={{ fontSize: 13, color: Cor.texto2, mb: 2 }}>Mais recentes primeiro · Horário de Brasília</Box>
      {error ? <div role="alert">Não foi possível consultar o histórico.
        <Button onClick={() => void refetch().catch(() => undefined)}>Tentar novamente</Button>
      </div> : !loading && !eventos.length && <p>Nenhuma alteração registrada desde a ativação do histórico.</p>}
      {eventos.map(e => <Box key={e.id} component="article" sx={{ bgcolor: Cor.base2, borderRadius: 3,
        mb: 1.5, p: 2, fontSize: 14, overflowWrap: "anywhere" }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, justifyContent: "space-between", mb: 1 }}>
          <strong>{e.origem}</strong>
          <time dateTime={e.instante}>{horario.format(new Date(e.instante))}</time>
        </Box>
        <div>{e.autorNome ? e.autorNome + " · " : ""}{e.perfil}{e.autorId && " #" + e.autorId}</div>
        <Box sx={{ color: Cor.texto2, fontSize: 12, mt: 0.5 }}>
          {[e.tela && telas[e.tela], e.ip && "IP " + e.ip, "Transação " + e.transacao].filter(Boolean).join(" · ")}
        </Box>
        <details open={e.acao === "UPDATE"}>
          <summary style={{ cursor: "pointer", marginTop: 12 }}>
            {e.passageiroId ? "Passageiro #" + e.passageiroId : "Voucher"} · {e.acao === "INSERT" ? "Inclusão"
              : e.acao === "DELETE" ? "Exclusão" : "Alteração"} ({e.alteracoes.length})
          </summary>
          {e.alteracoes.map(({ campo, antes, depois }) => <Box key={campo} sx={{ mt: 1, py: 1,
            borderTop: "1px solid " + Cor.texto2 + "40", "& strong": { textTransform: "capitalize" } }}>
            <strong>{nomes[campo] ?? campo.replace(/_id$/, "").replace(/_/g, " ")}</strong>
            <Box sx={{ whiteSpace: "pre-wrap", mt: 0.5 }}>
              <span style={{ color: Cor.texto2 }}>{formatar(campo, antes)}</span> → {formatar(campo, depois)}
            </Box>
          </Box>)}
        </details>
      </Box>)}
      {loading ? <p>Carregando histórico…</p> : eventos.length > 0 && eventos.length % 50 === 0 &&
        <Button onClick={mais}>Ver registros anteriores</Button>}
    </DialogContent>
  </Dialog>;
}
