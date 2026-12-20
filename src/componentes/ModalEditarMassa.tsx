import { useId, useMemo, useState, type ReactNode } from "react";
import { Box, Button, Dialog, Snackbar, Tab, Tabs } from "@mui/material";
import { gql, useQuery } from "@apollo/client";
import { useAdminLogado } from "../hooks/AdminLogado";
import { useTema } from "../hooks/temaContext";
import PreviaEdicaoMassa, { resumir, valoresComuns, type Alteracoes, type VoucherPrevia } from "./PreviaEdicaoMassa";
import { useEditarVouchersEmMassa } from "../hooks/useVouchers";

type Opcao = { id: string | number; nome: string };
type Rota = { id: string; origem: string; destino: string };
type DadosEmpresa = { unidades: Opcao[]; solicitantes: Opcao[]; rotas?: Rota[] };

const EMPRESAS = gql`
  query EmpresasEdicaoMassa($operadora: String!) {
    empresas: empresaClienteOper(operadoraId: $operadora) { id nome }
  }
`;

const DADOS_EMPRESA = gql`
  query ClienteEdicaoMassa($id: ID!, $extra: Boolean!) {
    unidades: listaUnidadesEmpresaClienteId(id: $id) { id nome }
    solicitantes: solicitantesEmpresaClienteId(id: $id) { id nome }
    rotas: rotaEmpresaClienteId(id: $id) @include(if: $extra) { id origem destino }
  }
`;

interface Props {
  visivel: boolean;
  setVisivel: (valor: boolean) => void;
  idsSelecionados: readonly (string | number)[];
  programacoes: readonly VoucherPrevia[];
  refetch: () => Promise<unknown>;
  aoSalvar: () => void;
}

const abas = ["Operação", "Cliente e trajeto", "Valores", "Observações"];

const valores = [
  ["Viagem", "valorViagem", "valorViagemRepasse"],
  ["Deslocamento", "valorDeslocamento", "valorDeslocamentoRepasse"],
  ["Hora parada", "valorHoraParada", "valorHoraParadaRepasse"],
] as const;

type CampoTarifa = typeof valores[number][1 | 2];
type Trecho = { origem: string; destino: string };
type Configuracao = Trecho & { id: number; tipo: string; horario: string };
type Modelo = Record<CampoTarifa, number | string | null> & {
  id: number; nomeModelo: string; empresaClienteId: string; unidadeClienteId: string; ativo: boolean;
};
type Modelos = {
  fixos?: (Modelo & { configuracoes: Configuracao[] })[];
  turnos?: (Modelo & Trecho)[];
};
const MODELOS = gql`
  query ModelosEdicaoMassa($operadora: ID!, $empresa: ID!, $fixo: Boolean!) {
    fixos: modelosVoucherFixo(operadoraId: $operadora) @include(if: $fixo) {
      id nomeModelo empresaClienteId unidadeClienteId ativo
      valorViagem valorViagemRepasse valorDeslocamento valorDeslocamentoRepasse
      valorHoraParada valorHoraParadaRepasse
      configuracoes { id tipo horario origem destino }
    }
    turnos: listarModelosVoucherTurno(filtro: {operadoraId: $operadora, empresaClienteId: $empresa}) @skip(if: $fixo) {
      id nomeModelo empresaClienteId unidadeClienteId ativo origem destino
      valorViagem valorViagemRepasse valorDeslocamento valorDeslocamentoRepasse
      valorHoraParada valorHoraParadaRepasse
    }
  }
`;

function moedaCampo(valor: number | string | null | undefined) {
  return valor == null ? "" : Number(valor).toFixed(2).replace(".", ",");
}
type Tarifa = Record<CampoTarifa, number> & { categoria: string };
type TarifasRota = { rota: { id: string; rotaValor: Tarifa[] | null } | null };
const camposTarifa = valores.flatMap(([, cobranca, repasse]) => [cobranca, repasse]);
const TARIFAS = gql`
  query TarifasEdicaoMassa($id: ID!) {
    rota(id: $id) {
      id
      rotaValor {
        categoria
        valorViagem valorViagemRepasse
        valorDeslocamento valorDeslocamentoRepasse
        valorHoraParada valorHoraParadaRepasse
      }
    }
  }
`;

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
  bloqueio,
  valor,
  alterar,
}: {
  valor?: string;
  alterar: (alvo: EventTarget) => void;
  titulo: string;
  nome: string;
  itens?: readonly (string | Opcao)[];
  bloqueio?: string;
}) {
  return (
    <Campo titulo={titulo}>
      <select name={nome} value={valor ?? ""} onChange={e => { e.stopPropagation(); alterar(e.target); }} disabled={!!bloqueio}>
        <option value="">{bloqueio || "Manter atual"}</option>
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

const MOTORISTAS = gql`
  query MotoristasEdicaoMassa($operadora: ID!) {
    motoristasOperadora(id: $operadora, orderBy: { field: nome, direction: asc }) {
      id nome tipoMotorista statusMotorista
    }
  }
`;

const VEICULOS = gql`
  query VeiculosEdicaoMassa($id: ID!, $agregado: Boolean!) {
    diretos: carroMotoristaId(idMotorista: $id) { id placa marca modelo }
    proprios: carrosAgregadoId(id: $id) @include(if: $agregado) { id placa marca modelo }
  }
`;

type Motorista = Opcao & { tipoMotorista: string | null; statusMotorista: boolean | null };
type Veiculo = { id: string; placa: string; marca: string; modelo: string };

type DadosEquipe = { motoristaId?: string; carroId?: string; alterar: (alvo: EventTarget) => void };
function Veiculos({ motorista, carroId, alterar }: DadosEquipe & { motorista?: Motorista }) {
  const { data, loading, error, refetch } = useQuery<{ diretos: Veiculo[]; proprios?: Veiculo[] }>(VEICULOS, {
    variables: { id: motorista?.id, agregado: motorista?.tipoMotorista === "Agregado" },
    skip: !motorista,
    fetchPolicy: "no-cache",
  });
  const lista = [...(data?.diretos ?? []), ...(data?.proprios ?? [])];
  const carros = Array.from(new Map(lista.map(c => [c.id, c])).values());
  const mensagem = !motorista ? "Selecione o motorista" : loading ? "Carregando veículos…"
    : error ? "Erro ao buscar veículos" : !carros.length ? "Nenhum veículo vinculado" : "Selecione o veículo";
  return <div>
    <Campo titulo="Veículo">
      <select name="carroId" value={carroId ?? ""} onChange={e => { e.stopPropagation(); alterar(e.target); }}
        disabled={!motorista || loading || !!error || !carros.length}>
        <option value="">{mensagem}</option>
        {carros.map(c => <option key={c.id} value={c.id}>{c.placa} · {c.marca} {c.modelo}</option>)}
      </select>
    </Campo>
    {error && <Button onClick={() => void refetch().catch(() => undefined)}>Tentar novamente</Button>}
  </div>;
}

function Equipe({ motoristaId: id, carroId, alterar }: DadosEquipe) {
  const operadora = useAdminLogado()?.operadora.id;
  const { data, loading, error, refetch } = useQuery<{ motoristasOperadora: Motorista[] }>(MOTORISTAS, {
    variables: { operadora }, skip: !operadora, fetchPolicy: "no-cache",
  });
  const motoristas = (data?.motoristasOperadora ?? []).filter(
    m => m.statusMotorista !== false && m.tipoMotorista !== "Excluido",
  );
  const motorista = motoristas.find(m => String(m.id) === id);
  return <div className="grade dupla">
    <div>
      <Campo titulo="Motorista">
        <select name="motoristaId" value={id ?? ""} onChange={e => { e.stopPropagation(); alterar(e.target); }}
          disabled={loading || !!error || !motoristas.length}>
          <option value="">{loading ? "Carregando motoristas…" : error ? "Erro ao buscar motoristas"
            : motoristas.length ? "Manter atual" : "Nenhum motorista disponível"}</option>
          {motoristas.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
      </Campo>
      {error && <Button onClick={() => void refetch().catch(() => undefined)}>Tentar novamente</Button>}
    </div>
    <Veiculos key={id} motorista={motorista} carroId={carroId} alterar={alterar} />
  </div>;
}

function ProgramacaoVouchers({ itens, comuns }: { itens: readonly VoucherPrevia[]; comuns: ReturnType<typeof valoresComuns> }) {
  const [data, definirData] = useState(comuns.dataProgramada ?? "");
  const [hora, definirHora] = useState(comuns.horaProgramada ?? "");
  return <>
    <h3>Programação</h3>
    <div className="grade dupla">
      <Campo titulo="Data programada">
        <input type="date" name="dataProgramada" value={data} onChange={e => definirData(e.target.value)} />
      </Campo>
      <Campo titulo="Horário programado">
        <input type="time" name="horaProgramada" value={hora} onChange={e => definirHora(e.target.value)} />
      </Campo>
    </div>
    <Box component="p" sx={{ fontSize: 13, mt: 1 }} aria-live="polite">
      {data && hora ? "Todos os vouchers terão a mesma data e hora."
        : data ? "Cada voucher mantém seu horário original."
        : hora ? "Cada voucher mantém sua data original."
        : "Deixe em branco o que deseja manter em cada voucher."}
    </Box>
    {(data || hora) && <Box component="details" sx={{ fontSize: 13, mt: 1, "& summary": { cursor: "pointer" } }}>
      <summary>Conferir programação por voucher</summary>
      <Box sx={{ maxHeight: 130, overflowY: "auto", lineHeight: 1.8 }}>
        {itens.map(item => {
          // O relatório guarda o horário local nos campos UTC.
          const original = new Date(item.dataHoraProgramado);
          if (Number.isNaN(original.getTime())) return <p key={item.id}>#{item.id} · Programação indisponível</p>;
          const iso = original.toISOString();
          const dia = (data || iso.slice(0, 10)).split("-").reverse().join("/");
          return <p key={item.id}>#{item.id} · {dia} às {hora || iso.slice(11, 16)}</p>;
        })}
      </Box>
    </Box>}
  </>;
}

function Numero({ nome, rotulo, inicial }: { nome: string; rotulo: string; inicial?: string }) {
  return (
    <input
      defaultValue={inicial}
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
  programacoes,
  refetch,
  aoSalvar,
}: Props) {
  const { Cor } = useTema();
  const { editar: salvar, loading: salvando } = useEditarVouchersEmMassa();
  const [erro, definirErro] = useState("");
  const [aviso, definirAviso] = useState("");
  const atalhos = [
    { titulo: "Concluir Todos", cor: Cor.ativo, icone: "✓" },
    { titulo: "Redefinir Todos", cor: Cor.extra, icone: "↺" },
    { titulo: "Remover Validação", cor: Cor.primaria, icone: "⊖" },
    { titulo: "Cancelar Todos", cor: Cor.atencao, icone: "⊗" },
  ];
  const [aba, setAba] = useState(0);
  const id = useId();
  const total = idsSelecionados.length;
  const [edicoes, definirEdicoes] = useState<Alteracoes>({});
  const [categoria, definirCategoria] = useState("");
  const [manuais, definirManuais] = useState<Partial<Record<CampoTarifa, string>>>({});
  const operadora = useAdminLogado()?.operadora.id;
  const comuns = useMemo(() => valoresComuns(programacoes), [programacoes]);
  const empresa = edicoes.empresaClienteId?.valor ?? comuns.empresaClienteId;
  const mesmaEmpresa = empresa === comuns.empresaClienteId;
  const natureza = edicoes.natureza?.valor ?? comuns.natureza;
  const motoristaId = edicoes.motoristaId?.valor ?? comuns.motoristaId;
  const carroId = edicoes.carroId?.valor ?? (motoristaId === comuns.motoristaId ? comuns.carroId : undefined);
  const extra = natureza === "Extra";
  const fixo = natureza === "Fixo";
  const usaModelo = fixo || natureza === "Turno";
  const clienteModelo = empresa;
  const unidade = edicoes.unidadeClienteId?.valor ?? (mesmaEmpresa ? comuns.unidadeClienteId : undefined);
  const mesmaBase = mesmaEmpresa && natureza === comuns.natureza;
  const vinculado = mesmaBase && unidade === comuns.unidadeClienteId ? comuns.modeloId : undefined;
  const [configuracoes, definirConfiguracoes] = useState<Record<string, string>>({});
  const consultaModelos = useQuery<Modelos>(MODELOS, {
    variables: { operadora: String(operadora), empresa: clienteModelo, fixo },
    skip: !visivel || !usaModelo || !operadora || !clienteModelo,
    fetchPolicy: "no-cache",
  });
  const modelos = (fixo ? consultaModelos.data?.fixos ?? [] : consultaModelos.data?.turnos ?? [])
    .filter(m => m.empresaClienteId === clienteModelo && (!unidade || m.unidadeClienteId === unidade)
      && (m.ativo || String(m.id) === vinculado));
  const modelo = usaModelo ? modelos.find(m => String(m.id) === edicoes.modeloId?.valor) : undefined;
  const referencia = usaModelo ? modelos.find(m => String(m.id) === vinculado) : undefined;
  const empresas = useQuery<{ empresas: Opcao[] }>(EMPRESAS, {
    variables: { operadora: String(operadora) },
    skip: !visivel || !operadora || (aba !== 1 && !empresa),
    fetchPolicy: "no-cache",
  });
  const cliente = useQuery<DadosEmpresa>(DADOS_EMPRESA, {
    variables: { id: empresa, extra }, skip: !visivel || !empresa, fetchPolicy: "no-cache",
  });
  const { unidades = [], solicitantes = [], rotas = [] } = cliente.data ?? {};
  const bloqueio = !empresa ? "Selecione a empresa" : cliente.loading ? "Carregando…"
    : cliente.error ? "Erro ao carregar" : undefined;
  const tipo = edicoes.tipoCorrida?.valor ?? comuns.tipoCorrida ?? "";
  const rotaId = edicoes.rotaId?.valor ?? (mesmaBase ? comuns.rotaId : undefined);
  const rota = extra ? rotas.find(r => String(r.id) === rotaId) : undefined;
  const consultaTarifas = useQuery<TarifasRota>(TARIFAS, {
    variables: { id: rota?.id }, skip: !visivel || !rota, fetchPolicy: "no-cache",
  });
  const dadosRota = consultaTarifas.data?.rota;
  const tarifas = rota && dadosRota?.id === rota.id ? dadosRota.rotaValor ?? [] : [];
  const tarifa = tarifas.length === 1 ? tarifas[0] : tarifas.find(t => t.categoria === categoria);
  const valorCampo = (campo: CampoTarifa) =>
    manuais[campo] ?? moedaCampo((modelo ?? (edicoes.rotaId || categoria ? tarifa : undefined))?.[campo]);
  const temSaida = programacoes.some(v => v.tipoCorrida === "Saida");
  const ambos = !tipo && temSaida && programacoes.some(v => v.tipoCorrida === "Entrada");
  const saida = tipo === "Saida" || (!tipo && temSaida && !ambos);
  const sentidos = ambos ? ["Entrada", "Saida"] : [saida ? "Saida" : "Entrada"];
  const modeloTrajeto = modelo ?? referencia;
  const aplicarTrajeto = !!(edicoes.rotaId || modelo || (edicoes.tipoCorrida && (rota || referencia)));
  const direto = rota ?? (modeloTrajeto && "origem" in modeloTrajeto ? modeloTrajeto : undefined);
  const trechos = sentidos.map(sentido => {
    const opcoes = modeloTrajeto && "configuracoes" in modeloTrajeto
      ? modeloTrajeto.configuracoes.filter(c => c.tipo === sentido) : [];
    const unico = opcoes.every(c => c.origem === opcoes[0].origem && c.destino === opcoes[0].destino);
    const trecho = direto
      ? sentido === "Saida" ? { origem: direto.destino, destino: direto.origem } : direto
      : unico ? opcoes[0] : opcoes.find(c => String(c.id) === configuracoes[sentido]);
    return { sentido, opcoes, unico, trecho };
  });
  const trajeto = trechos.every(t => t.trecho) ? trechos[0].trecho : undefined;
  const misto = aplicarTrajeto && !!trajeto && ambos;
  const previa = { ...edicoes };
  for (const campo of camposTarifa) {
    const valor = valorCampo(campo).trim();
    if (valor) previa[campo] = { valor, texto: valor };
  }
  if (aplicarTrajeto && trajeto) {
    for (const campo of ["origem", "destino"] as const) {
      if (edicoes[campo]) continue;
      const valor = trajeto[campo];
      const inverso = trechos[1]?.trecho?.[campo];
      previa[campo] = inverso != null
        ? { valor, valorSaida: inverso, texto: "Entrada · " + valor + " / Saída · " + inverso }
        : { valor, texto: valor };
    }
  }
  for (const campo of ["origem", "destino"] as const) {
    if (!previa[campo]?.valor.trim()) delete previa[campo];
  }
  const resumo = resumir(programacoes, previa);
  const carregando = !!((edicoes.rotaId && (cliente.loading || consultaTarifas.loading)) ||
    ((edicoes.modeloId || (usaModelo && edicoes.tipoCorrida)) && consultaModelos.loading) ||
    (extra && edicoes.tipoCorrida && rotaId && cliente.loading));
  const falha = resumo.erro || (total !== programacoes.length ? "A seleção mudou. Confira o relatório."
    : edicoes.modeloId && !modelo && !carregando ? "Confira o modelo selecionado."
    : edicoes.rotaId && !rota && !carregando ? "Confira a rota selecionada."
    : erro);
  const fechar = () => {
    if (salvando) return;
    setVisivel(false);
    definirErro("");
    setAba(0);
    definirEdicoes({});
    definirConfiguracoes({});
    definirCategoria("");
    definirManuais({});
  };

  async function aplicar() {
    if (salvando || carregando || !resumo.total || falha) return;
    try {
      const { data } = await salvar(resumo.input);
      const quantidade = data?.editarVouchersEmMassa?.count;
      if (quantidade !== resumo.total) throw new Error("Confira o resultado da edição no relatório.");
      fechar();
      aoSalvar();
      definirAviso(quantidade === 1 ? "1 voucher atualizado." : quantidade + " vouchers atualizados.");
    } catch (e) {
      definirErro(e instanceof Error ? e.message : "Não foi possível aplicar as alterações.");
      return;
    }
    try {
      await refetch();
    } catch {
      definirAviso("Alterações salvas. Recarregue o relatório para ver os dados atualizados.");
    }
  }

  function atualizarPrevia(alvo: EventTarget) {
    if (!(alvo instanceof HTMLInputElement || alvo instanceof HTMLSelectElement ||
      alvo instanceof HTMLTextAreaElement) || !alvo.name) return;
    const nome = alvo.name as keyof Alteracoes;
    const valor = nome === "origem" || nome === "destino" ? alvo.value : alvo.value.trim();
    const texto = alvo instanceof HTMLSelectElement ? alvo.selectedOptions[0]?.text || valor : valor;
    editar(nome, valor, texto);
  }

  function editar(nome: keyof Alteracoes, valor: string, texto: string) {
    definirErro("");
    const trocaBase = nome === "natureza" || nome === "empresaClienteId" || (usaModelo && nome === "unidadeClienteId");
    if (trocaBase || nome === "modeloId") definirManuais({});
    if (trocaBase || nome === "modeloId" || nome === "tipoCorrida") definirConfiguracoes({});
    if (trocaBase || (nome === "rotaId" && valor !== rotaId) || nome === "carroId" || nome === "motoristaId") {
      definirCategoria("");
    }
    const endereco = nome === "origem" || nome === "destino";
    definirEdicoes(anteriores => {
      const novas = { ...anteriores };
      if (nome === "motoristaId") delete novas.carroId;
      if (nome === "empresaClienteId") {
        delete novas.unidadeClienteId;
        delete novas.solicitanteId;
      }
      if (trocaBase) {
        delete novas.rotaId;
        delete novas.modeloId;
      }
      if (trocaBase || nome === "modeloId" || nome === "rotaId" || (nome === "tipoCorrida" && (rota || modeloTrajeto))) {
        delete novas.origem;
        delete novas.destino;
      }
      if (valor === comuns[nome] && nome !== "modeloId" && nome !== "rotaId" && !endereco) delete novas[nome];
      else if (valor || endereco || (nome === "observacao" && comuns.observacao))
        novas[nome] = { valor, texto: texto || "Remover observação" };
      else delete novas[nome];
      return novas;
    });
  }

  const tipoViagem = (
    <Campo titulo="Tipo da viagem">
      <select name="tipoCorrida" value={tipo} onChange={e => {
        e.stopPropagation();
        atualizarPrevia(e.target);
      }}>
        <option value="">Manter atual</option>
        <option value="Entrada">Entrada</option>
        <option value="Saida">Saída</option>
      </select>
    </Campo>
  );

  function campoTarifa(campo: CampoTarifa, rotulo: string) {
    return (
      <input
        name={campo}
        aria-label={rotulo}
        inputMode="decimal"
        placeholder="Manter atual"
        value={manuais[campo] ?? (valorCampo(campo) || comuns[campo] || "")}
        onChange={e => {
          e.stopPropagation();
          const valor = e.target.value;
          definirManuais(antes => ({ ...antes, [campo]: valor }));
        }}
      />
    );
  }

  const avisoMisto = <p>Há naturezas diferentes na seleção. Para editar trajetos e tarifas, selecione
    vouchers da mesma natureza ou defina uma natureza comum em Operação.</p>;
  const seletorModelo = (
    <Campo titulo={"Modelo de " + (fixo ? "voucher fixo" : "turno")}>
      <select name="modeloId" value={edicoes.modeloId?.valor ?? vinculado ?? ""}
        disabled={!modelos.length} onChange={e => { e.stopPropagation(); atualizarPrevia(e.target); }}>
        <option value="">{!clienteModelo ? "Selecione a empresa" : consultaModelos.loading ? "Carregando…"
          : consultaModelos.error ? "Falha ao carregar modelos"
          : !modelos.length ? (unidade ? "Nenhum modelo para esta unidade" : "Nenhum modelo para esta empresa")
          : "Manter modelo de cada voucher"}</option>
        {modelos.map(m => <option key={m.id} value={m.id}>{m.nomeModelo}</option>)}
      </select>
      {consultaModelos.error && <Button onClick={() => void consultaModelos.refetch().catch(() => undefined)}>
        Tentar novamente
      </Button>}
    </Campo>
  );
  const reaplicar = referencia && !modelo
    ? <Button onClick={() => editar("modeloId", String(referencia.id), referencia.nomeModelo)}>
        Reaplicar trajeto e valores do modelo
      </Button>
    : rota && !edicoes.rotaId
      ? <Button onClick={() => editar("rotaId", String(rota.id), rota.origem + " → " + rota.destino)}>
          Reaplicar rota
        </Button>
      : null;
  const paineis = [
    <>
      <h3>Dados da corrida</h3>
      <div className="grade">
        <Seletor
          titulo="Natureza"
          nome="natureza" valor={natureza} alterar={atualizarPrevia}
          itens={["Fixo", "Extra", "Turno"]}
        />
        {tipoViagem}
        <Seletor
          titulo="Status do voucher"
          nome="status" valor={edicoes.status?.valor ?? comuns.status} alterar={atualizarPrevia}
          itens={[
            "Aberto",
            ...(comuns.status === "EmAndamento" ? [{ id: "EmAndamento", nome: "Em andamento" }] : []),
            { id: "Concluido", nome: "Concluído" },
            "Cancelado",
          ]}
        />
      </div>
      <ProgramacaoVouchers itens={programacoes} comuns={comuns} />
      <h3>Equipe</h3>
      <Equipe motoristaId={motoristaId} carroId={carroId} alterar={atualizarPrevia} />
    </>,
    <>
      <h3>Dados do cliente</h3>
      <div className="grade">
        <Seletor
          titulo="Empresa cliente"
          nome="empresaClienteId" valor={empresa} alterar={atualizarPrevia}
          itens={empresas.data?.empresas}
          bloqueio={empresas.loading ? "Carregando…" : empresas.error ? "Erro ao carregar"
            : !empresas.data?.empresas.length ? "Nenhuma empresa" : undefined}
        />
        <Seletor
          titulo="Unidade"
          key={"unidade-" + empresa}
          nome="unidadeClienteId" valor={unidade} alterar={atualizarPrevia}
          itens={unidades}
          bloqueio={bloqueio ?? (!unidades.length ? "Nenhuma unidade" : undefined)}
        />
        <Seletor
          titulo="Solicitante"
          key={"solicitante-" + empresa}
          nome="solicitanteId" alterar={atualizarPrevia}
          valor={edicoes.solicitanteId?.valor ?? (mesmaEmpresa ? comuns.solicitanteId : undefined)}
          itens={solicitantes}
          bloqueio={bloqueio ?? (!solicitantes.length ? "Nenhum solicitante" : undefined)}
        />
      </div>
      {(empresas.error || cliente.error) && (
        <Button onClick={() => void (empresas.error ? empresas.refetch() : cliente.refetch()).catch(() => undefined)}>
          Tentar novamente
        </Button>
      )}
      <h3>Trajeto{natureza && " · " + natureza}</h3>
      {!extra && !usaModelo ? avisoMisto : <>
      <div className="grade dupla">
        {usaModelo ? seletorModelo : <Seletor key={"rota-" + empresa} titulo="Rota" nome="rotaId"
          valor={rotaId} alterar={atualizarPrevia}
          bloqueio={bloqueio ?? (!rotas.length ? "Nenhuma rota" : undefined)}
          itens={rotas.map(r => ({ id: r.id, nome: r.origem + " → " + r.destino }))} />}
        {tipoViagem}
        {fixo && aplicarTrajeto && trechos.map(({ sentido, opcoes, unico }) => {
          const titulo = sentido === "Saida" ? "Saída" : "Entrada";
          if (!opcoes.length) return <p key={sentido}>Sem trajeto de {titulo} no modelo.</p>;
          if (unico) return null;
          return <Campo key={sentido} titulo={"Trajeto de " + titulo}>
            <select value={configuracoes[sentido] ?? ""} onChange={e => {
              definirConfiguracoes({ ...configuracoes, [sentido]: e.target.value });
              definirEdicoes(antes => ({ ...antes, origem: undefined, destino: undefined }));
            }}>
              <option value="">Selecione o trajeto</option>
              {opcoes.map(c => <option key={c.id} value={c.id}>{c.horario} · {c.origem} → {c.destino}</option>)}
            </select>
          </Campo>;
        })}
        {(["origem", "destino"] as const).map(campo => (
          <Campo key={campo} titulo={campo === "origem" ? "Origem" : "Destino"}>
            {misto ? <Box sx={{ fontSize: 14, overflowWrap: "anywhere" }}>
              <p>Entrada · {previa[campo]?.valor}</p>
              <p>Saída · {previa[campo]?.valorSaida}</p>
            </Box> : <input name={campo} placeholder="Manter atual"
              value={edicoes[campo]?.valor ?? previa[campo]?.valor ?? (mesmaBase ? comuns[campo] : "") ?? ""}
              onChange={e => { e.stopPropagation(); atualizarPrevia(e.target); }} />}
          </Campo>
        ))}
      </div>
      {reaplicar}
      {usaModelo && !modelo && !referencia && <p>Selecione um modelo para carregar o trajeto e os valores.</p>}
      {fixo && aplicarTrajeto && !trajeto && <p>Sem um trajeto definido para cada sentido, os endereços atuais são mantidos por padrão.</p>}
      {misto && <Box component="p" sx={{ mt: 1, fontSize: 13 }}>
        Cada voucher mantém seu sentido. Escolha Entrada ou Saída para usar o mesmo trajeto em todos.
      </Box>}
      </>}
    </>,
    <>
      {!extra && !usaModelo ? avisoMisto : <>
      <Box sx={{ mb: 2 }}>
        <div className="grade dupla">
          {usaModelo ? seletorModelo : <Campo titulo="Categoria do veículo">
            <select value={tarifa?.categoria ?? ""} disabled={!tarifas.length}
              onChange={e => definirCategoria(e.target.value)}>
              {tarifas.length !== 1 && <option value="">
                {!rota ? "Selecione a rota" : consultaTarifas.loading ? "Carregando…"
                  : consultaTarifas.error ? "Falha ao carregar" : tarifas.length ? "Selecione a categoria" : "Sem tarifas"}
              </option>}
              {tarifas.map(t => <option key={t.categoria} value={t.categoria}>
                {t.categoria === "Onibus" ? "Ônibus" : t.categoria}
              </option>)}
            </select>
          </Campo>}
          {Object.keys(manuais).length > 0 && (
            <Button onClick={() => definirManuais({})} sx={{ alignSelf: "end", textTransform: "none" }}>
              {modelo ? "Restaurar valores do modelo" : tarifa ? "Restaurar valores da rota" : "Limpar valores manuais"}
            </Button>
          )}
        </div>
        {usaModelo ? <Box component="p" aria-live="polite" sx={{ fontSize: 13, mt: 1 }}>
          {modelo ? "Cobrança e repasse do modelo selecionado. Ajustes manuais têm prioridade."
            : referencia ? "Os campos preenchidos mostram os valores comuns aos vouchers. Os demais mantêm os valores individuais."
            : "Cada voucher mantém seus valores. Selecione um modelo para carregar o trajeto e os valores de toda a seleção."}
        </Box> : consultaTarifas.error && rota ? <Box role="alert" sx={{ fontSize: 13 }}>
          Não foi possível consultar as tarifas.
          <Button onClick={() => void consultaTarifas.refetch().catch(() => undefined)}>Tentar novamente</Button>
        </Box> : <Box component="p" aria-live="polite" sx={{ fontSize: 13, mt: 1 }}>
          {!rota ? "Escolha a rota em Cliente e trajeto ou preencha os valores manualmente."
            : consultaTarifas.loading ? "Consultando valores da rota…"
            : !tarifas.length ? "Esta rota não tem tarifas cadastradas. Preencha os valores manualmente."
            : !tarifa ? "Escolha a categoria para preencher a cobrança e o repasse de toda a seleção."
            : !edicoes.rotaId && !categoria ? "Os valores atuais são mantidos até que a tarifa seja reaplicada."
            : "A tarifa vale para toda a seleção. Valores editados manualmente têm prioridade."}
        </Box>}
      </Box>
      {reaplicar}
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
                {campoTarifa(cobranca, titulo + " — cobrança")}
              </td>
              <td>
                {campoTarifa(repasse, titulo + " — repasse")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </>}
      <div className="grade">
        <Campo titulo="Estacionamento (R$)">
          <Numero nome="valorEstacionamento" rotulo="Estacionamento" inicial={comuns.valorEstacionamento} />
        </Campo>
        <Campo titulo="Pedágio (R$)">
          <Numero nome="valorPedagio" rotulo="Pedágio" inicial={comuns.valorPedagio} />
        </Campo>
        <Campo titulo="Tempo parado (h)">
          <Numero nome="qntTempoParado" rotulo="Tempo parado em horas" inicial={comuns.qntTempoParado} />
        </Campo>
      </div>
    </>,
    <Campo titulo="Observação do operador">
      <textarea
        name="observacao" defaultValue={comuns.observacao}
        rows={3}
        placeholder="Digite a observação para os vouchers selecionados"
      />
    </Campo>,
  ];

  return (
    <>
    <Snackbar open={!!aviso} message={aviso} autoHideDuration={6000} onClose={() => definirAviso("")} />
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
          width: "min(1060px, calc(100% - 24px))",
          maxWidth: "none",
          display: "grid",
          gridTemplateColumns: "minmax(240px, 284px) minmax(0, 1fr)",
          gridTemplateRows: "minmax(0, 1fr)",
          gap: 2,
          m: "12px",
          maxHeight: "calc(100dvh - 24px)",
          bgcolor: "transparent",
          backgroundImage: "none",
          boxShadow: "none",
          overflow: "visible",
          colorScheme: Cor.tipo === "modoEscuro" ? "dark" : "light",
          "@media (max-width: 979px)": {
            width: "min(760px, calc(100% - 24px))",
            display: "flex",
            flexDirection: "column",
            overflowY: "auto",
            gap: 1.5,
            "& > aside": { order: 1, flex: "0 0 clamp(150px, 27dvh, 230px)" },
            "& > .editorMassa": { minHeight: "min(480px, 85dvh)" },
          },
        },
        "& .MuiDialog-paper > aside, & .editorMassa": {
          boxSizing: "border-box",
          boxShadow: Cor.sombra,
          border: "1px solid " + Cor.texto2 + "50",
          borderRadius: "22px",
          bgcolor: Cor.base,
          color: Cor.texto1,
          overflow: "hidden",
        },
      }}
    >
      <PreviaEdicaoMassa vouchers={programacoes} resumo={resumo} />
      <Box className="editorMassa" aria-busy={salvando} onChangeCapture={() => definirErro("")}
        onChange={e => atualizarPrevia(e.target)}
        ref={(el: HTMLElement | null) => { if (el) el.inert = salvando; }}
        sx={{ display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0,
          p: { xs: 1.5, sm: 2.5 }, "&&.editorMassa": { overflowY: "auto" } }}>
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
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          "@media (min-width: 720px)": { gridTemplateColumns: "repeat(4, minmax(0, 1fr))" },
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
              px: 0.75,
              overflowWrap: "anywhere",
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
          minHeight: 120,
          py: 2,
          "& [role=tabpanel]": { minHeight: { sm: 245 } },
          "& h3": { fontSize: 15, color: Cor.primariaTxt, m: "0 0 12px" },
          "& h3:not(:first-child)": {
            mt: 2.5,
            pt: 2,
            borderTop: "1px solid " + Cor.texto2 + "40",
          },
          "& .grade": {
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(3, minmax(0,1fr))" },
            gap: 1.5,
          },
          "& .grade.dupla": {
            gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" },
          },
          "& .grade > *": { minWidth: 0 },
          "& select:disabled": { opacity: 0.65, cursor: "not-allowed", bgcolor: Cor.base2 },
          "& select": { textOverflow: "ellipsis" },
          "& .campo": {
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr)",
            gap: 0.75,
            minWidth: 0,
          },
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

      {falha && <Box role="alert" sx={{ fontSize: 13, color: Cor.atencao, py: 1 }}>
        {falha}
        {erro && <Button size="small" onClick={() => definirErro("")}>Dispensar</Button>}
      </Box>}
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
          disabled={!resumo.total || salvando || carregando || !!falha}
          onClick={aplicar}
          variant="contained"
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
          {salvando ? "Salvando…" : carregando ? "Carregando…" : "Aplicar alterações"}
        </Button>
      </Box>
      </Box>
    </Dialog>
    </>
  );
}
