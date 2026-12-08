import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from "@mui/material";
import { saveAs } from "file-saver";
import { useId, useRef, useState, type ReactNode } from "react";
import { useTema } from "../hooks/temaContext";

export default function ModalImportacaoCsv<Linha extends { id: string | number | null }>({
  titulo, escopo, instrucoes, nomeArquivo, gerarArquivo, lerArquivo, importar, recarregar, renderizarBotao,
}: {
  titulo: string;
  escopo: { rotulo: string; nome: string };
  instrucoes: string;
  nomeArquivo: string;
  gerarArquivo?: () => string | Promise<string>;
  renderizarBotao?: (abrir: () => void) => ReactNode;
  lerArquivo: (conteudo: string) => Linha[];
  importar: (linhas: Linha[]) => Promise<{ criadas: number; atualizadas: number }>;
  recarregar: () => Promise<unknown>;
}) {
  const { Cor } = useTema();
  const tituloId = useId();
  const arquivoId = useId();
  const ocupado = useRef(false);
  const [aberto, setAberto] = useState(false);
  const [processando, setProcessando] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [arquivoValidado, setArquivoValidado] = useState<{
    nome: string;
    linhas: Linha[];
  } | null>(null);
  async function validarArquivo(arquivo: File) {
    if (ocupado.current) return;
    ocupado.current = true;
    setProcessando(true);
    setMensagem("");
    setArquivoValidado(null);
    try {
      if (!/\.csv$/i.test(arquivo.name) || arquivo.size > 1024 * 1024) {
        throw new Error("Selecione um arquivo CSV de até 1 MB.");
      }
      const linhas = lerArquivo(await arquivo.text());
      const tamanhoLote = new TextEncoder().encode(JSON.stringify(linhas)).length;
      if (tamanhoLote > 95 * 1024) {
        throw new Error("Os dados excedem o tamanho de um lote. Divida o CSV em arquivos menores.");
      }
      setArquivoValidado({ nome: arquivo.name, linhas });
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : "Falha ao ler o CSV.");
    } finally {
      ocupado.current = false;
      setProcessando(false);
    }
  }

  async function importarArquivo() {
    if (!arquivoValidado || ocupado.current) return;
    ocupado.current = true;
    setProcessando(true);
    setMensagem("");
    const { linhas } = arquivoValidado;
    try {
      const { criadas, atualizadas } = await importar(linhas);
      setArquivoValidado(null);
      const resumo = `Importação concluída. ${criadas} criada(s) e ${atualizadas} atualizada(s).`;
      setMensagem(resumo);
      try {
        await recarregar();
      } catch {
        setMensagem(resumo + " Recarregue a página para atualizar a lista.");
      }
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : "Falha ao importar o CSV.");
    } finally {
      ocupado.current = false;
      setProcessando(false);
    }
  }

  const novas = arquivoValidado?.linhas.filter(({ id }) => id === null).length ?? 0;
  const estiloAcao = { borderRadius: "12px", fontSize: 14, textTransform: "none" };

  function abrir() {
    setMensagem("");
    setArquivoValidado(null);
    setAberto(true);
  }

  async function baixarArquivo() {
    if (!gerarArquivo || ocupado.current) return;
    ocupado.current = true;
    setExportando(true);
    setMensagem("");
    try {
      const csv = new Blob([await gerarArquivo()], { type: "text/csv;charset=utf-8" });
      saveAs(csv, nomeArquivo);
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : "Falha ao baixar o CSV.");
    } finally {
      ocupado.current = false;
      setExportando(false);
    }
  }

  const ocupadoDialogo = processando || exportando;

  return (
    <>
      {renderizarBotao ? renderizarBotao(abrir) : <Button
        variant="outlined"
        aria-haspopup="dialog"
        onClick={abrir}
        sx={{ color: Cor.primariaTxt, borderColor: Cor.primaria, borderRadius: 3, textTransform: "none", whiteSpace: "nowrap" }}
      >
        {titulo}
      </Button>}
      <Dialog
        open={aberto}
        onClose={() => { if (!ocupado.current) setAberto(false); }}
        aria-labelledby={tituloId}
        fullWidth
        maxWidth="xs"
        slotProps={{
          paper: {
            sx: {
              width: 420,
              maxWidth: "calc(100% - 32px)",
              m: 2,
              p: "15px",
              borderRadius: "22px",
              bgcolor: Cor.base,
              color: Cor.texto1,
            },
          },
        }}
      >
        <DialogTitle id={tituloId} sx={{ color: Cor.secundaria, fontSize: 16, fontWeight: 700 }}>
          {titulo}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.25} alignItems="flex-start" sx={{ fontSize: 14 }}>
            <p>{escopo.rotulo} <strong style={{ color: Cor.primaria }}>{escopo.nome}</strong></p>
            <p style={{ color: Cor.texto2, fontSize: 12 }}>
              {instrucoes}
            </p>
            <Button
              disabled={!gerarArquivo || ocupadoDialogo}
              sx={{ ...estiloAcao, color: Cor.secundaria, px: 0 }}
              onClick={() => void baixarArquivo()}
            >
              {exportando ? "Preparando CSV..." : "Baixar CSV"}
            </Button>
            <label htmlFor={arquivoId}>Enviar CSV atualizado</label>
            <input
              id={arquivoId}
              type="file"
              accept=".csv,text/csv"
              disabled={ocupadoDialogo}
              style={{ width: "100%", font: "inherit" }}
              onChange={(evento) => {
                const arquivo = evento.currentTarget.files?.[0];
                evento.currentTarget.value = "";
                if (arquivo) void validarArquivo(arquivo);
              }}
            />
            {arquivoValidado && (
              <p aria-live="polite" style={{ overflowWrap: "anywhere" }}>
                {arquivoValidado.nome}<br />
                <strong style={{ color: Cor.primaria }}>{novas} nova(s)</strong>
                {" e "}{arquivoValidado.linhas.length - novas} atualização(ões).
              </p>
            )}
            {(processando || mensagem) && (
              <p role="status" style={{ whiteSpace: "pre-line" }}>
                {processando ? (arquivoValidado ? "Importando..." : "Validando arquivo...") : mensagem}
              </p>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={ocupadoDialogo} onClick={() => setAberto(false)} sx={{ ...estiloAcao, color: Cor.texto2 }}>
            {arquivoValidado ? "Cancelar" : "Fechar"}
          </Button>
          <Button
            variant="contained"
            disabled={ocupadoDialogo || !arquivoValidado}
            onClick={() => void importarArquivo()}
            sx={{ ...estiloAcao, color: Cor.base, bgcolor: Cor.secundaria }}
          >
            Importar CSV
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
