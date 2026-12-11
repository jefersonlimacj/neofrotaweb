import { gql, useMutation, useQuery } from "@apollo/client";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import styled from "styled-components";
import { useAdminLogado } from "../hooks/AdminLogado";
import { useTema } from "../hooks/temaContext";

const MOTORISTAS_CONTROLE = gql`
  query MotoristasParaControle($filtro: FiltroControleMotoristas!) {
    motoristasParaControle(filtro: $filtro) {
      pagina
      total
      ativos
      inativos
      cnhsAVencer
      cnhsVencidas
      tipos
      marcasModelos { marca modelo }
      veiculosSemMotorista { id placa marca modelo vinculado }
      motoristas {
        id
        nome
        email
        fotoMotorista
        cpf
        vCnh
        statusMotorista
        tipoMotorista
        veiculosControle { id placa marca modelo vinculado }
      }
    }
  }
`;

const RESTAURAR_MOTORISTA = gql`
  mutation RestaurarMotorista($id: ID!, $tipo: TipoMotoristaRestaurado!) {
    restaurarMotorista(id: $id, tipo: $tipo) {
      id
      email
      tipoMotorista
      statusMotorista
    }
  }
`;

const ATIVAR_MOTORISTA = gql`
  mutation AtivarMotorista($id: ID!) {
    ativarMotorista(id: $id) {
      id
      statusMotorista
    }
  }
`;

type VeiculoControle = { id: number; placa: string; marca: string; modelo: string; vinculado: boolean };

type Motorista = {
  id: string;
  nome: string | null;
  email: string | null;
  fotoMotorista: string | null;
  cpf: string | null;
  vCnh: string | null;
  statusMotorista: boolean | null;
  tipoMotorista: string | null;
  veiculosControle: VeiculoControle[];
};

type SituacaoCNH = "valida" | "avencer" | "vencida" | "semdata";
const ROTULOS_CNH: Record<SituacaoCNH, string> = {
  valida: "Válida",
  avencer: "Vence em até 30 dias",
  vencida: "Vencida",
  semdata: "Sem validade informada",
};
const FILTROS_VAZIOS = { nome: "", placa: "", marca: "", modelo: "", cnh: "", tipo: "" };
const normalizarVeiculo = (valor: string) =>
  valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const DIA_EM_MS = 86_400_000;
const DATA_CNH = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", dateStyle: "short" });
const DATA_BAHIA = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Bahia", year: "numeric", month: "numeric", day: "numeric",
});

function hojeEmDias(agora: Date) {
  const partes = DATA_BAHIA.formatToParts(agora);
  const valor = (tipo: string) => Number(partes.find((parte) => parte.type === tipo)?.value);
  return Date.UTC(valor("year"), valor("month") - 1, valor("day")) / DIA_EM_MS;
}

function obterSituacaoCNH(validade: string | null, hoje: number) {
  const vencimento = validade ? new Date(validade) : null;
  if (!vencimento || !Number.isFinite(vencimento.getTime())) {
    return { vencimento: null, situacao: "semdata" as const };
  }
  const dias = Math.floor(vencimento.getTime() / DIA_EM_MS) - hoje;
  const situacao: SituacaoCNH = dias < 0 ? "vencida" : dias <= 30 ? "avencer" : "valida";
  return { vencimento, situacao };
}

type PaginaMotoristas = {
  pagina: number;
  total: number;
  ativos: number;
  inativos: number;
  cnhsAVencer: number;
  cnhsVencidas: number;
  tipos: string[];
  marcasModelos: { marca: string; modelo: string }[];
  veiculosSemMotorista: VeiculoControle[];
  motoristas: Motorista[];
};

const COLUNAS = [
  { rotulo: "ID", chave: "id" },
  { rotulo: "Nome", chave: "nome" },
  { rotulo: "E-mail", chave: "email" },
  { rotulo: "CPF", chave: "cpf" },
  { rotulo: "Tipo", chave: "tipoMotorista" },
  { rotulo: "Veículos", chave: "placas" },
  { rotulo: "Validade da CNH", chave: "vCnh" },
];

function ListaMotoristasAgregados() {
  const { Cor } = useTema();
  const operadoraId = useAdminLogado()?.operadora?.id;
  const [filtros, setFiltros] = useState(FILTROS_VAZIOS);
  const [parametros, setParametros] = useSearchParams();
  const mostrarExcluidos = parametros.get("lista") === "excluidos";
  const tipoFiltrado = mostrarExcluidos ? "" : filtros.tipo;
  const filtrosAtivos = Boolean(filtros.nome || filtros.placa || filtros.marca || filtros.modelo || filtros.cnh || tipoFiltrado);
  const [ordenacao, setOrdenacao] = useState({ coluna: 1, ascendente: true });
  const paginaDaUrl = Number(parametros.get("pagina"));
  const pagina = Number.isInteger(paginaDaUrl) && paginaDaUrl >= 1 && paginaDaUrl <= 2147483647
    ? paginaDaUrl : 1;
  const limiteDaUrl = Number(parametros.get("limite"));
  const limite = [25, 50, 100].includes(limiteDaUrl) ? limiteDaUrl : 25;
  const token = localStorage.getItem("token");
  const context = { headers: { authorization: token ? `Bearer ${token}` : "" } };
  const { data, previousData, loading, error, refetch } = useQuery<{ motoristasParaControle: PaginaMotoristas }>(
    MOTORISTAS_CONTROLE,
    {
      variables: { filtro: {
        ...filtros, tipo: tipoFiltrado, cnh: filtros.cnh || null, excluidos: mostrarExcluidos,
        pagina, limite, coluna: COLUNAS[ordenacao.coluna].chave, direcao: ordenacao.ascendente ? "asc" : "desc",
      } },
      context,
      skip: !operadoraId || !token,
      fetchPolicy: "cache-and-network",
      notifyOnNetworkStatusChange: true,
    },
  );

  const [restaurar, { loading: restaurando }] = useMutation(RESTAURAR_MOTORISTA);
  const [ativar, { loading: ativando }] = useMutation(ATIVAR_MOTORISTA);
  const [acao, setAcao] = useState<{ motorista: Motorista; tipo: "restaurar" | "ativar" } | null>(null);
  const [tipoRestaurado, setTipoRestaurado] = useState("");
  const [erroAcao, setErroAcao] = useState("");
  const [mensagem, setMensagem] = useState("");
  const salvando = restaurando || ativando;

  function abrirAcao(motorista: Motorista, tipo: "restaurar" | "ativar") {
    setAcao({ motorista, tipo });
    setTipoRestaurado("");
    setErroAcao("");
    setMensagem("");
  }

  async function confirmarAcao() {
    if (!acao || salvando || (acao.tipo === "restaurar" && !tipoRestaurado)) return;
    const id = acao.motorista.id;
    setErroAcao("");
    try {
      if (acao.tipo === "restaurar") {
        await restaurar({ variables: { id, tipo: tipoRestaurado }, context });
        setMensagem("Motorista restaurado e mantido na lista de inativos.");
      } else {
        await ativar({ variables: { id }, context });
        setMensagem("Motorista ativado.");
      }
      setAcao(null);
      void refetch().catch(() => {});
    } catch (erro) {
      setErroAcao(erro instanceof Error ? erro.message : "Não foi possível atualizar o motorista.");
    }
  }

  const hoje = hojeEmDias(new Date());
  const consulta = data?.motoristasParaControle;
  const resultados = (consulta?.motoristas ?? []).map((motorista) => ({
    ...motorista, ...obterSituacaoCNH(motorista.vCnh, hoje),
  }));
  const opcoesConsulta = consulta ?? previousData?.motoristasParaControle;
  const tipos = opcoesConsulta?.tipos ?? [];
  const pares = opcoesConsulta?.marcasModelos ?? [];
  const veiculosSemMotorista = consulta?.veiculosSemMotorista ?? [];
  const marcas = [...new Map(pares.map(({ marca }) => [normalizarVeiculo(marca), marca])).values()];
  const modelos = [...new Map(pares
    .filter(({ marca, modelo }) => modelo && (!filtros.marca || normalizarVeiculo(marca) === normalizarVeiculo(filtros.marca)))
    .map(({ modelo }) => [normalizarVeiculo(modelo), modelo])).values()]
    .sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" }));
  const total = consulta?.total ?? 0;
  const paginaAtual = consulta?.pagina ?? pagina;
  const totalPaginas = Math.max(1, Math.ceil(total / limite));
  const resumo = [
    { rotulo: "Ativos", total: consulta?.ativos, cor: Cor.ativo },
    { rotulo: "Inativos", total: consulta?.inativos, cor: Cor.texto2 },
    { rotulo: "CNHs a vencer em 30 dias", total: consulta?.cnhsAVencer, cor: Cor.secundaria },
    { rotulo: "CNHs vencidas", total: consulta?.cnhsVencidas, cor: Cor.atencao },
  ];
  const secoes = mostrarExcluidos
    ? [{ titulo: "Motoristas excluídos", linhas: resultados }]
    : [
      { titulo: "Motoristas ativos", linhas: resultados.filter(({ statusMotorista }) => statusMotorista === true) },
      { titulo: "Motoristas inativos", linhas: resultados.filter(({ statusMotorista }) => statusMotorista === false) },
      { titulo: "Motoristas sem status informado", linhas: resultados.filter(({ statusMotorista }) => statusMotorista === null) },
    ].filter(({ linhas }) => linhas.length);

  function atualizarPaginacao(novaPagina: number, novoLimite = limite) {
    const proximos = new URLSearchParams(parametros);
    if (novaPagina === 1) proximos.delete("pagina");
    else proximos.set("pagina", String(novaPagina));
    if (novoLimite === 25) proximos.delete("limite");
    else proximos.set("limite", String(novoLimite));
    if (proximos.toString() !== parametros.toString()) setParametros(proximos, { replace: true });
  }

  function alternarExcluidos() {
    const proximos = new URLSearchParams(parametros);
    if (mostrarExcluidos) proximos.delete("lista");
    else proximos.set("lista", "excluidos");
    proximos.delete("pagina");
    setParametros(proximos);
  }

  function alterarFiltro(campo: keyof typeof FILTROS_VAZIOS, valor: string) {
    atualizarPaginacao(1);
    setFiltros((atual) => ({ ...atual, [campo]: valor, ...(campo === "marca" ? { modelo: "" } : {}) }));
  }

  const card: CSSProperties = {
    width: "100%", minWidth: 0, backgroundColor: Cor.base2,
    borderRadius: 22, boxShadow: Cor.sombra, padding: 15, color: Cor.texto1,
  };
  const campo: CSSProperties = {
    width: "100%", padding: "9px 12px", minHeight: 38, borderRadius: 12,
    border: "1px solid " + Cor.texto2 + "50", backgroundColor: Cor.base2, color: Cor.texto1, font: "inherit",
  };
  const rotulo: CSSProperties = { display: "grid", gap: 5, fontSize: 13 };
  const cabecalho: CSSProperties = { textAlign: "left", backgroundColor: Cor.texto2 + "25", padding: 8 };
  const celula: CSSProperties = { padding: "6px 8px", borderBottom: "1px solid " + Cor.texto2 + "25" };
  const corSituacao: Record<SituacaoCNH, string> = {
    valida: Cor.ativo, avencer: Cor.secundaria, vencida: Cor.atencao, semdata: Cor.texto2,
  };

  function renderizarPaginacao(posicao: "superior" | "inferior") {
    return (
      <nav aria-label={`Paginação ${posicao} de motoristas`} style={{ ...card, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 13 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          Motoristas por página
          <select
            value={limite}
            onChange={(evento) => atualizarPaginacao(1, Number(evento.target.value))}
            style={{ ...campo, width: "auto" }}
          >
            {[25, 50, 100].map((quantidade) => <option key={quantidade} value={quantidade}>{quantidade}</option>)}
          </select>
        </label>
        <span aria-live={posicao === "superior" ? "polite" : undefined}>
          {loading ? "Carregando..." : total
            ? `${(paginaAtual - 1) * limite + 1}–${Math.min(paginaAtual * limite, total)} de ${total}`
            : "0 motoristas"}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Button size="small" disabled={loading || paginaAtual <= 1} onClick={() => atualizarPaginacao(paginaAtual - 1)}>
            Anterior
          </Button>
          <span>Página {paginaAtual} de {totalPaginas}</span>
          <Button size="small" disabled={loading || paginaAtual >= totalPaginas} onClick={() => atualizarPaginacao(paginaAtual + 1)}>
            Próxima
          </Button>
        </div>
      </nav>
    );
  }

  return (
    <div style={{ width: "100%", minWidth: 0, display: "grid", gap: 16 }}>
      <section style={card} aria-labelledby="consulta-motoristas">
        <h2 id="consulta-motoristas" style={{ fontSize: 16, color: Cor.secundaria, marginBottom: 12 }}>
          Controle de Motoristas
        </h2>
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
          {data && !mostrarExcluidos && resumo.map(({ rotulo, total, cor }) => (
            <span key={rotulo} style={{ backgroundColor: cor + "18", padding: "6px 10px", borderRadius: 12, fontSize: 12 }}>
              <strong style={{ color: cor }}>{total}</strong> {rotulo}
            </span>
          ))}
          <button
            type="button"
            onClick={alternarExcluidos}
            style={{ ...campo, width: "auto", minHeight: 0, padding: "6px 12px", color: Cor.secundaria, cursor: "pointer", fontSize: 12 }}
          >
            {mostrarExcluidos ? "Voltar para motoristas" : "Excluídos"}
          </button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 160px), 1fr))", gap: 10 }}>
          <label style={rotulo}>
            Nome do motorista
            <input style={campo} type="search" value={filtros.nome} onChange={(e) => alterarFiltro("nome", e.target.value)} />
          </label>
          <label style={rotulo}>
            Placa do veículo
            <input style={campo} type="search" value={filtros.placa} onChange={(e) => alterarFiltro("placa", e.target.value)} />
          </label>
          <label style={rotulo}>
            Marca do veículo
            <select style={campo} value={filtros.marca} onChange={(e) => alterarFiltro("marca", e.target.value)}>
              <option value="">Todas as marcas</option>
              {marcas.map((marca) => <option key={marca} value={marca}>{marca}</option>)}
            </select>
          </label>
          <label style={rotulo}>
            Modelo do veículo
            <select style={campo} value={filtros.modelo} onChange={(e) => alterarFiltro("modelo", e.target.value)}>
              <option value="">Todos os modelos</option>
              {modelos.map((modelo) => <option key={modelo} value={modelo}>{modelo}</option>)}
            </select>
          </label>
          <label style={rotulo}>
            Validade da CNH
            <select style={campo} value={filtros.cnh} onChange={(e) => alterarFiltro("cnh", e.target.value)}>
              <option value="">Todas as situações</option>
              {Object.entries(ROTULOS_CNH).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
            </select>
          </label>
          {!mostrarExcluidos && (
            <label style={rotulo}>
              Tipo de motorista
              <select style={campo} value={filtros.tipo} onChange={(e) => alterarFiltro("tipo", e.target.value)}>
                <option value="">Todos os tipos</option>
                {tipos.map((tipo) => <option key={tipo} value={tipo}>{tipo}</option>)}
              </select>
            </label>
          )}
        </div>
        {filtrosAtivos && (
          <button type="button" onClick={() => { atualizarPaginacao(1); setFiltros(FILTROS_VAZIOS); }} style={{ ...campo, width: "auto", cursor: "pointer", marginTop: 10 }}>
            Limpar filtros
          </button>
        )}
      </section>

      {mensagem && <p role="status" style={{ color: Cor.texto1 }}>{mensagem}</p>}
      {error && <p role="alert" style={{ color: Cor.atencao }}>Não foi possível carregar os motoristas.</p>}
      {loading && !data && <p role="status" style={{ color: Cor.texto1 }}>Carregando motoristas...</p>}
      {renderizarPaginacao("superior")}
      {consulta && !total && !mostrarExcluidos && !veiculosSemMotorista.length && (
        <p style={{ ...card, fontSize: 13 }}>Nenhum motorista encontrado com os filtros atuais.</p>
      )}
      {consulta && secoes.map(({ titulo, linhas }) => (
          <section key={titulo} style={card} aria-label={titulo}>
            <h2 style={{ color: Cor.secundaria, fontSize: 15, marginBottom: 10 }}>
              {titulo} <span style={{ color: Cor.texto2, fontWeight: 400 }}>({linhas.length})</span>
            </h2>
            {linhas.length ? (
              <div style={{ overflowX: "auto" }}>
                <table aria-label={titulo} style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th scope="col" style={cabecalho}>Foto</th>
                      {COLUNAS.map(({ rotulo }, coluna) => {
                        const selecionada = ordenacao.coluna === coluna;
                        return (
                          <th key={rotulo} scope="col" aria-sort={selecionada ? ordenacao.ascendente ? "ascending" : "descending" : undefined} style={cabecalho}>
                            <button
                              type="button"
                              style={{ background: "transparent", border: 0, color: "inherit", font: "inherit", fontWeight: 600, cursor: "pointer", textAlign: "left" }}
                              onClick={() => {
                                atualizarPaginacao(1);
                                setOrdenacao((atual) => ({ coluna, ascendente: atual.coluna !== coluna || !atual.ascendente }));
                              }}
                            >
                              {rotulo} {selecionada && <span aria-hidden="true">{ordenacao.ascendente ? "↑" : "↓"}</span>}
                            </button>
                          </th>
                        );
                      })}
                      <th scope="col" style={cabecalho}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {linhas.map((motorista) => (
                      <tr key={motorista.id}>
                        <td style={celula}>
                          <img
                            src={motorista.fotoMotorista || "https://iyqleanlhzcnndzuugkg.supabase.co/storage/v1/object/public/neofrotabkt/foto_perfil_motorista/default.png"}
                            alt=""
                            loading="lazy"
                            style={{ width: 44, height: 44, borderRadius: 12, objectFit: "cover" }}
                          />
                        </td>
                        <td style={celula}>{motorista.id}</td>
                        <td style={celula}>{motorista.nome || "—"}</td>
                        <td style={celula}>{motorista.email || "—"}</td>
                        <td style={celula}>{motorista.cpf || "—"}</td>
                        <td style={celula}>{mostrarExcluidos ? "Excluído" : motorista.tipoMotorista || "—"}</td>
                        <td style={celula}>
                          {motorista.veiculosControle.length ? motorista.veiculosControle.map((veiculo) => (
                            <div key={veiculo.id}>
                              <strong>{veiculo.placa || "—"}</strong>{" "}
                              <span>{veiculo.marca} {veiculo.modelo}</span>
                              {!veiculo.vinculado && <div style={{ fontSize: 11, color: Cor.secundaria }}>Proprietário · sem vínculo</div>}
                            </div>
                          )) : "—"}
                        </td>
                        <td style={celula}>
                          {motorista.vencimento && <div>{DATA_CNH.format(motorista.vencimento)}</div>}
                          <strong style={{ color: corSituacao[motorista.situacao], fontSize: 12 }}>
                            {ROTULOS_CNH[motorista.situacao]}
                          </strong>
                        </td>
                        <td style={celula}>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          <BotaoVerPerfil
                            to={`/motorista/${motorista.id}`}
                            state={{ buscaAgregados: parametros.toString() }}
                            $cor={Cor.primaria}
                            $texto={Cor.texto1}
                          >
                            <span aria-hidden="true" style={{ fontFamily: "Icone", fontSize: 18 }}>visibility</span>
                            Ver perfil
                          </BotaoVerPerfil>
                          {(mostrarExcluidos || motorista.statusMotorista === false) && (
                            <Button
                              type="button"
                              variant="outlined"
                              size="small"
                              onClick={() => abrirAcao(motorista, mostrarExcluidos ? "restaurar" : "ativar")}
                              sx={{ color: Cor.secundaria, borderColor: Cor.secundaria, borderRadius: "12px", textTransform: "none" }}
                            >
                              {mostrarExcluidos ? "Restaurar" : "Ativar"}
                            </Button>
                          )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p style={{ fontSize: 13, color: Cor.texto2 }}>Nenhum motorista nesta lista com os filtros atuais.</p>}
          </section>
      ))}
      {veiculosSemMotorista.length > 0 && (
        <section style={card} aria-label="Veículos sem conta de motorista">
          <h2 style={{ color: Cor.secundaria, fontSize: 15, marginBottom: 10 }}>Veículos sem conta de motorista</h2>
          <ul style={{ listStyle: "none", display: "grid", gap: 6, fontSize: 13 }}>
            {veiculosSemMotorista.map((veiculo) => (
              <li key={veiculo.id}><strong>{veiculo.placa || "—"}</strong> · {veiculo.marca} {veiculo.modelo}</li>
            ))}
          </ul>
        </section>
      )}
      {renderizarPaginacao("inferior")}
      <Dialog
        open={acao !== null}
        onClose={() => { if (!salvando) setAcao(null); }}
        aria-labelledby="titulo-acao-motorista"
        fullWidth
        maxWidth="xs"
        slotProps={{ paper: { sx: { borderRadius: "22px", bgcolor: Cor.base2, color: Cor.texto1 } } }}
      >
        <DialogTitle id="titulo-acao-motorista" sx={{ fontSize: 16, fontWeight: 700, color: Cor.secundaria }}>
          {acao?.tipo === "restaurar" ? "Restaurar motorista" : "Ativar motorista"}
        </DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 10/8, fontSize: 14 }}>
          <strong>{acao?.motorista.nome || `Motorista #${acao?.motorista.id}`}</strong>
          {acao?.tipo === "restaurar" ? (
            <>
              <p>O e-mail original será recuperado e o motorista voltará para a lista de inativos.</p>
              <label style={rotulo}>
                Tipo do motorista
                <select style={campo} value={tipoRestaurado} disabled={salvando} onChange={(e) => setTipoRestaurado(e.target.value)}>
                  <option value="">Selecione o tipo</option>
                  <option value="Agregado">Agregado</option>
                  <option value="Funcionario">Funcionário</option>
                </select>
              </label>
            </>
          ) : <p>O motorista poderá voltar a acessar o aplicativo e receber novos vouchers.</p>}
          {erroAcao && <p role="alert" style={{ color: Cor.atencao }}>{erroAcao}</p>}
        </DialogContent>
        <DialogActions>
          <Button disabled={salvando} onClick={() => setAcao(null)} sx={{ color: Cor.texto2, textTransform: "none" }}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            disabled={!acao || salvando || (acao.tipo === "restaurar" && !tipoRestaurado)}
            onClick={() => void confirmarAcao()}
            sx={{ bgcolor: Cor.secundaria, color: Cor.base, borderRadius: "12px", textTransform: "none" }}
          >
            {salvando ? "Salvando..." : acao?.tipo === "restaurar" ? "Restaurar" : "Ativar"}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}

const BotaoVerPerfil = styled(Link)<{ $cor: string; $texto: string }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid ${({ $cor }) => $cor};
  border-radius: 12px;
  background-color: ${({ $cor }) => $cor}24;
  color: ${({ $texto }) => $texto};
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  transition: background-color 160ms ease, transform 160ms ease;

  span {
    color: ${({ $cor }) => $cor};
  }

  &:hover {
    background-color: ${({ $cor }) => $cor}45;
    transform: translateY(-1px);
  }

  &:focus-visible {
    outline: 2px solid ${({ $cor }) => $cor};
    outline-offset: 2px;
  }

  &:active {
    transform: translateY(0);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
    transform: none;
  }
`;

export default ListaMotoristasAgregados;
