import { useId, useState, type ReactNode } from "react";
import { Box, Button, Dialog, Tab, Tabs } from "@mui/material";
import { useTema } from "../hooks/temaContext";

type Opcao = { id: string | number; nome: string };
type Listas = Partial<
  Record<
    | "motoristas"
    | "veiculos"
    | "empresas"
    | "unidades"
    | "solicitantes"
    | "rotas",
    readonly Opcao[]
  >
>;

interface Props {
  visivel: boolean;
  setVisivel: (valor: boolean) => void;
  idsSelecionados: readonly (string | number)[];
  refetch?: unknown; // Compatibilidade com a chamada atual do modal.
  opcoes?: Listas;
}

const abas = ["Operação", "Cliente e trajeto", "Valores", "Observações"];

const valores = [
  ["Viagem", "valorViagem", "valorViagemRepasse"],
  ["Deslocamento", "valorDeslocamento", "valorDeslocamentoRepasse"],
  ["Hora parada", "valorHoraParada", "valorHoraParadaRepasse"],
];

function Campo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <label className="campo">
      <span>{titulo}</span>
      {children}
    </label>
  );
}

function Seletor({
  titulo,
  nome,
  itens = [],
}: {
  titulo: string;
  nome: string;
  itens?: readonly (string | Opcao)[];
}) {
  return (
    <Campo titulo={titulo}>
      <select name={nome} defaultValue="">
        <option value="">Manter atual</option>
        {itens.map((item) => {
          const valor = typeof item === "string" ? item : item.id;
          const texto = typeof item === "string" ? item : item.nome;
          return (
            <option key={valor} value={valor}>
              {texto}
            </option>
          );
        })}
      </select>
    </Campo>
  );
}

function Numero({ nome, rotulo }: { nome: string; rotulo: string }) {
  return (
    <input
      name={nome}
      aria-label={rotulo}
      inputMode="decimal"
      placeholder="Manter atual"
    />
  );
}

export default function ModalEditarMassa({
  visivel,
  setVisivel,
  idsSelecionados,
  opcoes = {},
}: Props) {
  const { Cor } = useTema();
  const atalhos = [
    { titulo: "Concluir Todos", cor: Cor.ativo, icone: "✓" },
    { titulo: "Redefinir Todos", cor: Cor.extra, icone: "↺" },
    { titulo: "Remover Validação", cor: Cor.primaria, icone: "⊖" },
    { titulo: "Cancelar Todos", cor: Cor.atencao, icone: "⊗" },
  ];
  const [aba, setAba] = useState(0);
  const id = useId();
  const total = idsSelecionados.length;
  const fechar = () => setVisivel(false);

  const paineis = [
    <>
      <h3>Dados da corrida</h3>
      <div className="grade">
        <Seletor
          titulo="Natureza"
          nome="natureza"
          itens={["Fixo", "Extra", "Turno"]}
        />
        <Seletor
          titulo="Tipo da corrida"
          nome="tipoCorrida"
          itens={["Entrada", { id: "Saida", nome: "Saída" }]}
        />
        <Seletor
          titulo="Status do voucher"
          nome="status"
          itens={[
            "Aberto",
            { id: "Concluido", nome: "Concluído" },
            "Cancelado",
          ]}
        />
      </div>
      <h3>Programação e equipe</h3>
      <div className="grade">
        <Campo titulo="Data e hora programadas">
          <input type="datetime-local" name="dataHoraProgramado" />
        </Campo>
        <Seletor
          titulo="Motorista"
          nome="motoristaId"
          itens={opcoes.motoristas}
        />
        <Seletor titulo="Veículo" nome="carroId" itens={opcoes.veiculos} />
      </div>
    </>,
    <>
      <h3>Dados do cliente</h3>
      <div className="grade">
        <Seletor
          titulo="Empresa cliente"
          nome="empresaClienteId"
          itens={opcoes.empresas}
        />
        <Seletor
          titulo="Unidade"
          nome="unidadeClienteId"
          itens={opcoes.unidades}
        />
        <Seletor
          titulo="Solicitante"
          nome="solicitanteId"
          itens={opcoes.solicitantes}
        />
      </div>
      <h3>Trajeto</h3>
      <div className="grade">
        <Seletor titulo="Rota" nome="rotaId" itens={opcoes.rotas} />
        <Campo titulo="Origem">
          <input name="origem" placeholder="Manter atual" />
        </Campo>
        <Campo titulo="Destino">
          <input name="destino" placeholder="Manter atual" />
        </Campo>
      </div>
    </>,
    <>
      <table aria-label="Valores de cobrança e repasse">
        <thead>
          <tr>
            <th>Item</th>
            <th>Cobrança (R$)</th>
            <th>Repasse (R$)</th>
          </tr>
        </thead>
        <tbody>
          {valores.map(([titulo, cobranca, repasse]) => (
            <tr key={cobranca}>
              <th scope="row">{titulo}</th>
              <td>
                <Numero nome={cobranca} rotulo={titulo + " — cobrança"} />
              </td>
              <td>
                <Numero nome={repasse} rotulo={titulo + " — repasse"} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="grade">
        <Campo titulo="Estacionamento (R$)">
          <Numero nome="valorEstacionamento" rotulo="Estacionamento" />
        </Campo>
        <Campo titulo="Pedágio (R$)">
          <Numero nome="valorPedagio" rotulo="Pedágio" />
        </Campo>
        <Campo titulo="Tempo parado (h)">
          <Numero nome="qntTempoParado" rotulo="Tempo parado em horas" />
        </Campo>
      </div>
    </>,
    <div className="observacoes">
      <Campo titulo="Observação do operador">
        <textarea
          name="observacao"
          rows={3}
          placeholder="Digite a observação para os vouchers selecionados"
        />
      </Campo>
      <Campo titulo="Observação do motorista">
        <textarea
          readOnly
          rows={2}
          placeholder="Registro individual de cada motorista"
        />
      </Campo>
    </div>,
  ];

  return (
    <Dialog
      open={visivel}
      onClose={fechar}
      maxWidth={false}
      aria-labelledby={id + "-titulo"}
      aria-describedby={id + "-descricao"}
      sx={{
        "& .MuiBackdrop-root": {
          backdropFilter: "blur(3px)",
          bgcolor: Cor.base + "90",
        },
        "& .MuiDialog-paper": {
          width: "min(960px, calc(100% - 24px))",
          m: "12px",
          p: { xs: 1.5, sm: 2.5 },
          maxHeight: "calc(100dvh - 24px)",
          boxSizing: "border-box",
          boxShadow: Cor.sombra,
          border: "1px solid " + Cor.texto2 + "50",
          colorScheme: Cor.tipo === "modoEscuro" ? "dark" : "light",
          borderRadius: "22px",
          bgcolor: Cor.base,
          color: Cor.texto1,
        },
      }}
    >
      <Box
        component="header"
        sx={{ borderBottom: "1px solid", borderColor: Cor.primariaTxt, pb: 1 }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1,
          }}
        >
          <Box
            component="h2"
            id={id + "-titulo"}
            sx={{ m: 0, mr: "auto", fontSize: 18, color: Cor.primariaTxt }}
          >
            Edição em massa de vouchers
          </Box>
          <strong style={{ fontSize: 13 }}>
            {total}{" "}
            {total === 1 ? "voucher selecionado" : "vouchers selecionados"}
          </strong>
          <Button
            onClick={fechar}
            aria-label="Fechar modal"
            sx={{ minWidth: 32, p: 0, fontSize: 24, color: "inherit" }}
          >
            ×
          </Button>
        </Box>
        <Box component="p" id={id + "-descricao"} sx={{ m: 0, fontSize: 13 }}>
          Somente os campos alterados serão aplicados aos vouchers selecionados.
        </Box>
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(4, 1fr)" },
          gap: 1,
          my: 1.5,
        }}
      >
        {atalhos.map(({ titulo, cor, icone }) => (
          <Button
            key={titulo}
            disabled
            variant="outlined"
            sx={{
              borderRadius: "12px",
              textTransform: "none",
              lineHeight: 1.2,
              minHeight: 40,
              "&.Mui-disabled": {
                color: Cor.primariaTxt,
                borderColor: cor,
                backgroundColor: cor + "12",
              },
            }}
          >
            <span
              aria-hidden="true"
              style={{ color: cor, marginRight: 8, fontSize: 20 }}
            >
              {icone}
            </span>
            {titulo}
          </Button>
        ))}
      </Box>

      <Tabs
        value={aba}
        onChange={(_, indice: number) => setAba(indice)}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Seções da edição em massa"
        sx={{
          flexShrink: 0,
          borderBottom: "1px solid",
          borderColor: Cor.texto2 + "50",
          "& .MuiTabs-indicator": { bgcolor: Cor.primariaTxt },
          "& .MuiTab-root": {
            textTransform: "none",
            color: Cor.texto2,
            fontWeight: 600,
          },
          "& .Mui-selected.MuiTab-root": { color: Cor.primariaTxt },
        }}
      >
        {abas.map((titulo, i) => (
          <Tab
            key={titulo}
            label={titulo}
            id={id + "-aba-" + i}
            aria-controls={id + "-painel-" + i}
          />
        ))}
      </Tabs>

      <Box
        sx={{
          overflowY: "auto",
          minHeight: 0,
          py: 2,
          "& [role=tabpanel]": { minHeight: { sm: 245 } },
          "& h3": { fontSize: 15, color: Cor.primariaTxt, m: "0 0 12px" },
          "& .grade + h3": {
            mt: 2.5,
            pt: 2,
            borderTop: "1px solid " + Cor.texto2 + "40",
          },
          "& .grade": {
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0,1fr))" },
            gap: 1.5,
          },
          "& .campo, & .observacoes": {
            display: "grid",
            gap: 0.75,
            minWidth: 0,
          },
          "& .observacoes": { gap: 2 },
          "& .campo > span": {
            color: Cor.texto2,
            fontSize: 13,
            fontWeight: 600,
          },
          "& input, & select, & textarea": {
            width: "100%",
            boxSizing: "border-box",
            minWidth: 0,
            minHeight: 40,
            border: "1px solid " + Cor.texto2 + "60",
            borderRadius: "12px",
            p: "9px 12px",
            font: "inherit",
            fontSize: 14,
            color: Cor.texto1,
            bgcolor: Cor.base,
          },
          "& input::placeholder, & textarea::placeholder": {
            color: Cor.texto2,
            opacity: 1,
          },
          "& input:focus-visible, & select:focus-visible, & textarea:focus-visible":
            { outline: "2px solid " + Cor.secundaria, outlineOffset: 1 },
          "& option": { color: Cor.texto1, bgcolor: Cor.base2 },
          "& textarea": { resize: "vertical" },
          "& textarea[readonly], & thead": { bgcolor: Cor.base2 },
          "& table": {
            width: "100%",
            tableLayout: "fixed",
            borderCollapse: "collapse",
            mb: 2,
            fontSize: 13,
          },
          "& th, & td": {
            border: "1px solid " + Cor.texto2 + "40",
            textAlign: "left",
            p: { xs: 0.5, sm: 1 },
          },
        }}
      >
        {paineis.map((conteudo, i) => (
          <section
            key={abas[i]}
            role="tabpanel"
            hidden={aba !== i}
            id={id + "-painel-" + i}
            aria-labelledby={id + "-aba-" + i}
          >
            {conteudo}
          </section>
        ))}
      </Box>

      <Box
        component="footer"
        sx={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 1,
          pt: 1.5,
          borderTop: "1px solid " + Cor.texto2 + "40",
        }}
      >
        <Button
          onClick={fechar}
          variant="outlined"
          sx={{
            color: Cor.texto1,
            borderColor: Cor.texto2 + "60",
            borderRadius: "12px",
            textTransform: "none",
          }}
        >
          Fechar
        </Button>
        <Button
          disabled
          variant="outlined"
          sx={{
            borderRadius: "12px",
            textTransform: "none",
            "&.Mui-disabled": {
              color: Cor.primariaTxt,
              borderColor: Cor.primaria,
              bgcolor: Cor.primaria + "24",
            },
          }}
        >
          Aplicar alterações
        </Button>
      </Box>
    </Dialog>
  );
}
