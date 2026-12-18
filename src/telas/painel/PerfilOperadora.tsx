import { gql, useMutation, useQuery } from "@apollo/client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { acesso, type Operadora } from "./dados";

type Nota = { id: string; numero: string | null; valor: string | null; emissao: string; pagamento: string | null };
const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
type Perfil = {
  vouchers: { Fixo: number; Extra: number; Turno: number };
  motoristas: { valida: number; avencer: number; vencida: number; semdata: number };
  notas: Nota[];
};
type Props = { operadora: Operadora; token: string; voltar: () => void; sair: () => void };
const consultar = gql`
  query PerfilCliente($operadoraId: ID!) {
    perfilOperadora(operadoraId: $operadoraId) {
      vouchers { Fixo Extra Turno }
      motoristas { valida avencer vencida semdata }
      notas { id numero valor emissao pagamento }
    }
  }
`;
const gravar = gql`
  mutation SalvarNota($operadoraId: ID!, $id: ID, $data: NotaOperadoraInput!) {
    salvarNotaOperadora(operadoraId: $operadoraId, id: $id, data: $data) { id }
  }
`;
const dataBR = (data: string) => data.split("-").reverse().join("/");

function Indicadores({ titulo, itens, detalhe }: {
  titulo: string; itens: [string, number][]; detalhe: string;
}) {
  const total = itens.reduce((s, [, n]) => s + n, 0);
  return <section className="nfTabela nfIndicadores">
    <header><div><h2>{titulo}</h2><p>{detalhe}</p></div>
      <strong>{total.toLocaleString("pt-BR")}</strong></header>
    <dl>{itens.map(([rotulo, n]) => <div key={rotulo}>
      <dt>{rotulo}</dt><dd>{n.toLocaleString("pt-BR")}</dd>
      <progress aria-label={rotulo} value={n} max={total || 1}/>
    </div>)}</dl>
  </section>;
}

export function PerfilOperadora({ operadora, token, voltar, sair }: Props) {
  const operadoraId = operadora.id;
  const { data, loading, error, refetch } = useQuery<{perfilOperadora: Perfil}>(consultar, {
    ...acesso(token), variables: { operadoraId },
  });
  const [salvar, estado] = useMutation(gravar, acesso(token));
  const [edicao, editar] = useState<Nota | "nova" | null>(null);
  const [emissao, definirEmissao] = useState("");
  const [aviso, informar] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const nota = edicao === "nova" ? null : edicao;
  const erro = estado.error?.graphQLErrors[0];
  const expirada = [erro, error?.graphQLErrors[0]].some(e => e?.extensions?.code === "UNAUTHENTICATED");
  useEffect(() => { if (expirada) sair(); }, [expirada, sair]);
  useEffect(() => { if (edicao) ref.current?.showModal(); }, [edicao]);

  function abrir(item: Nota | "nova") {
    estado.reset();
    informar("");
    definirEmissao(item === "nova" ? "" : item.emissao);
    editar(item);
  }
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const dados = { numero: form.get("numero") || null, valor: form.get("valor") || null,
      emissao, pagamento: form.get("pagamento") || null };
    if (nota?.pagamento && !dados.pagamento && !window.confirm("Remover o pagamento e reabrir esta nota?")) return;
    const resultado = await salvar({ variables: { operadoraId, id: nota?.id, data: dados } }).catch(() => null);
    if (!resultado?.data) return;
    editar(null);
    informar("Nota salva.");
    await refetch().catch(() => informar("Nota salva. Recarregue o histórico."));
  }

  const perfil = data?.perfilOperadora;
  if (!perfil) return <>
    <button onClick={voltar}>← Operadoras</button>
    {loading ? <p>Carregando perfil…</p> : <>
      <p role="alert">Não foi possível carregar o perfil.</p>
      <button onClick={() => refetch()}>Tentar novamente</button>
    </>}
  </>;
  const { vouchers: v, motoristas: m, notas } = perfil;
  const pagas = notas.filter(n => n.pagamento).length;
  return <>
    <button onClick={voltar}>← Operadoras</button>
    <header><div><small>PERFIL DA OPERADORA</small><h1>{operadora.nome}</h1>
      <p>{[operadora.rSocial, operadora.cnpj].filter(Boolean).join(" · ")}</p></div>
      <span className={operadora.statusOperadora ? "nfAtiva" : "nfInativa"}>
        {operadora.statusOperadora ? "Ativa" : "Inativa"}
      </span>
    </header>
    <div className="nfPerfilGrid">
      <Indicadores titulo="Vouchers gerados" detalhe="Todo o histórico · Todos os status"
        itens={[["Fixos", v.Fixo], ["Extras", v.Extra], ["Turnos", v.Turno]]}/>
      <Indicadores titulo="Motoristas por validade da CNH" detalhe="Ativos e inativos · Excluídos fora da contagem"
        itens={[["Válida por mais de 30 dias", m.valida], ["Vence em até 30 dias", m.avencer],
          ["Vencida", m.vencida], ["Sem data de validade", m.semdata]]}/>
    </div>
    <section className="nfTabela">
      <header><div><h2>Notas e pagamentos</h2><p>Em aberto · {notas.length - pagas}　 Pagas · {pagas}</p></div>
        <button className="nfPrincipal" onClick={() => abrir("nova")}>+ Registrar nota</button></header>
      {aviso && <p role="status">{aviso}</p>}
      {!notas.length ? <p>Nenhuma nota registrada para esta operadora.</p> :
        <div className="nfScroll"><table>
          <thead><tr><th>Nota</th><th>Valor</th><th>Emissão</th><th>Pagamento</th><th>Situação</th><th>Ações</th></tr></thead>
          <tbody>{notas.map(n => <tr key={n.id}>
            <td>{n.numero || "#" + n.id}</td>
            <td>{n.valor ? reais.format(Number(n.valor)) : "Não informado"}</td><td>{dataBR(n.emissao)}</td>
            <td>{n.pagamento ? dataBR(n.pagamento) : "—"}</td>
            <td><span className={n.pagamento ? "nfAtiva" : "nfPendente"}>{n.pagamento ? "Paga" : "Em aberto"}</span></td>
            <td><button onClick={() => abrir(n)}>{n.pagamento ? "Editar" : "Editar / registrar pagamento"}</button></td>
          </tr>)}</tbody>
        </table></div>}
    </section>
    {edicao && <dialog ref={ref} aria-labelledby="nfNota" onCancel={e => {
      e.preventDefault();
      if (!estado.loading) editar(null);
    }}>
      <form onSubmit={enviar}>
        <div><h2 id="nfNota">{nota ? "Editar nota" : "Registrar nota"}</h2><p>{operadora.nome}</p></div>
        <label>Número da nota (opcional)<input name="numero" maxLength={60} defaultValue={nota?.numero || ""}/></label>
        <label>Valor da nota (R$)<input name="valor" inputMode="decimal" maxLength={16}
          placeholder="1.234,56" required={!nota || !!nota.valor}
          defaultValue={nota?.valor?.replace(".", ",") || ""}/></label>
        <label>Data de emissão<input type="date" required value={emissao} onChange={e => definirEmissao(e.target.value)}/></label>
        <label>Data de pagamento (opcional)<input type="date" name="pagamento" min={emissao} defaultValue={nota?.pagamento || ""}/></label>
        <p>Deixe o pagamento em branco se a nota estiver em aberto.</p>
        {estado.error && <p role="alert">{erro?.extensions?.code === "BAD_USER_INPUT" ? erro.message : "Não foi possível salvar a nota."}</p>}
        <footer><button type="button" disabled={estado.loading} onClick={() => editar(null)}>Cancelar</button>
          <button className="nfPrincipal" disabled={estado.loading}>{estado.loading ? "Salvando…" : "Salvar"}</button></footer>
      </form>
    </dialog>}
  </>;
}
