import { Acompanhamento } from "../componentes/Acompanhamento";
import type { Permissao } from "../api/financeiro";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import {
  useCancelarConvite,
  useConvites,
  useExcluirFamilia,
  useFamilias,
  useGerarConvite,
  useMembros,
  useMudarNotificacoesDoMembro,
  useMudarPapel,
  useRemoverMembro,
  useRenomearFamilia,
  type Convite,
  type Membro,
} from "../api/financeiro";
import { useUsuarioAtual } from "../api/usuario";
import { CabecalhoDeSubpagina } from "../componentes/CabecalhoDeSubpagina";
import { Icone } from "../componentes/Icone";
import { JanelaDeConfirmacao } from "../componentes/JanelaDeConfirmacao";
import { EsqueletoDeLista, EstadoDeErro, IconeEmCirculo } from "../componentes/Visual";
import { useFamiliaAtual } from "../contexto/familia";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { formatarDataEHora } from "../utilidades/datas";


const TAMANHO_MAXIMO_DO_NOME_DA_FAMILIA = 60;

export function ConfigurarFamilia() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const ehDono = familia.papel === "dono";
  return (
    <main className={classes.pagina}>
      <div>
        <CabecalhoDeSubpagina titulo={textos.familia.configurarTitulo} voltarPara="/familia" />
        <p className={`mt-2 ${classes.subtituloDaPagina}`}>{textos.familia.voceE[familia.papel]}</p>
      </div>
      {ehDono ? <NomeDaFamilia /> : <p className={`${classes.cartao} text-lg font-semibold`}>{familia.nome}</p>}
      {ehDono && <Acompanhamento key={familia.id} />}
      <Membros />
      {ehDono && <Convites key={familia.id} />}
      <ZonaDeSaida />
    </main>
  );
}

function NomeDaFamilia() {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const renomear = useRenomearFamilia({ familiaId: familia.id });
  const [nome, setNome] = useState(familia.nome);
  const mudou = nome.trim() !== "" && nome.trim() !== familia.nome;

  function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    renomear.mutate(
      { nome: nome.trim() },
      { onSuccess: () => mostrarAviso({ texto: textos.familia.nomeAlterado }), onError: (erro) => mostrarAviso({ texto: erro.message }) },
    );
  }

  return (
    <form onSubmit={aoSalvar} className={`${classes.cartao} flex flex-col gap-2`}>
      <label className={classes.rotuloDeCampo}>
        {textos.familia.nomeDaFamilia}
        <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={TAMANHO_MAXIMO_DO_NOME_DA_FAMILIA} required className={classes.campo} />
      </label>
      {mudou && (
        <button type="submit" disabled={renomear.isPending} className={classes.botaoPrimario}>
          {renomear.isPending ? textos.geral.salvando : textos.familia.salvarNome}
        </button>
      )}
    </form>
  );
}

function Membros() {
  const textos = useTextos();
  const { familia } = useFamiliaAtual();
  const uid=useUsuarioAtual().data?.uid;
  const membros = useMembros({ familiaId: familia.id });
  const [membroEscolhido, setMembroEscolhido] = useState<Membro | null>(null);
  const ehDono = familia.papel === "dono";

  return (
    <section>
      {!ehDono && membros.data && <section className={classes.cartao+" mb-4"}>
        <h2 className="font-semibold">Meu acesso nesta família</h2>
        <p>{familia.permissoes?.map(p=>textos.permissoes[p]).join(" · ")||"Somente ver"}</p>
        <p>{membros.data.find(m=>m.uid===uid)?.recebeNotificacoes?"Recebe notificações":"Sem notificações"}</p>
      </section>}
      <h2 className={classes.tituloDaSecao}>{textos.familia.membros}</h2>
      {membros.isPending && <EsqueletoDeLista linhas={2} />}
      {membros.isError && <EstadoDeErro mensagem={membros.error.message} aoTentarDeNovo={() => void membros.refetch()} />}
      <ul className={classes.listaAgrupada}>
        {membros.data?.map((membro) => {
          const podeMexer = ehDono;
          const conteudo = (
            <>
              <IconeEmCirculo icone="familia" tom={membro.papel === "dono" ? "destaque" : "neutro"} tamanho="pequeno" />
              <span className="min-w-0 flex-1 break-all">
                {membro.email || textos.geral.semEmail}
                {membro.ehVoce && <span className="text-texto-suave"> {textos.geral.voce}</span>}
              </span>
              <span className={`shrink-0 text-right ${classes.textoPequenoSuave}`}>
                {textos.papeis[membro.papel]}
                {!membro.recebeNotificacoes && <span className="block">{textos.familia.semNotificacoes}</span>}
              </span>
            </>
          );
          return (
            <li key={membro.uid}>
              {podeMexer ? (
                <button
                  type="button"
                  onClick={() => setMembroEscolhido(membro)}
                  className={classes.linhaClicavel}
                >
                  {conteudo}
                </button>
              ) : (
                <div className="flex items-center gap-3 p-4">{conteudo}</div>
              )}
            </li>
          );
        })}
      </ul>
      {membroEscolhido && <OpcoesDoMembro membro={membroEscolhido} aoFechar={() => setMembroEscolhido(null)} />}
    </section>
  );
}

function OpcoesDoMembro({ membro, aoFechar }: { membro: Membro; aoFechar: () => void }) {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const mudarPapel = useMudarPapel({ familiaId: familia.id });
  const mudarNotificacoes = useMudarNotificacoesDoMembro({ familiaId: familia.id });
  const remover = useRemoverMembro({ familiaId: familia.id });
  const [recebeNotificacoes, setRecebeNotificacoes] = useState(membro.recebeNotificacoes);
  const podeMudarPapel = familia.papel === "dono" && membro.papel !== "dono";
  const [permissoes, setPermissoes] = useState<Permissao[]>(membro.permissoes ?? []);
  const [removendo, setRemovendo] = useState(false);

  if (removendo) {
    return (
      <JanelaDeConfirmacao
        titulo={textos.familia.removerMembroTitulo}
        texto={textos.familia.confirmarRemover(membro.email || textos.geral.semEmail)}
        rotuloDeConfirmar={textos.familia.remover}
        aoConfirmar={() =>
          remover.mutate(
            { membroUid: membro.uid, saindo: false },
            {
              onSuccess: () => {
                mostrarAviso({ texto: textos.familia.membroRemovido });
                aoFechar();
              },
            },
          )
        }
        aoCancelar={aoFechar}
        ocupado={remover.isPending}
        podeConfirmar
        perigosa
        erro={remover.error?.message ?? null}
      />
    );
  }

  return (
    <JanelaDeConfirmacao
      titulo={membro.email || textos.geral.semEmail}
      texto={podeMudarPapel ? textos.familia.explicacaoDoPapel : textos.familia.explicacaoDasNotificacoes}
      rotuloDeConfirmar={podeMudarPapel ? textos.familia.salvarPapel : textos.geral.fechar}
      aoConfirmar={() => (podeMudarPapel ? mudarPapel.mutate({ membroUid: membro.uid, permissoes, papel: permissoes.length ? "editor" : "leitor" }, { onSuccess: aoFechar }) : aoFechar())}
      aoCancelar={aoFechar}
      ocupado={mudarPapel.isPending}
      podeConfirmar={!mudarNotificacoes.isPending}
      perigosa={false}
      erro={mudarPapel.error?.message ?? mudarNotificacoes.error?.message ?? null}
    >
      {podeMudarPapel && <Permissoes valores={permissoes} mudar={setPermissoes} />}
      <label className="flex items-center justify-between gap-3">
        <span>{textos.familia.recebeNotificacoes}</span>
        <input
          type="checkbox"
          checked={recebeNotificacoes}
          disabled={mudarNotificacoes.isPending}
          onChange={(evento) => {
            const novoValor = evento.target.checked;
            setRecebeNotificacoes(novoValor);
            mudarNotificacoes.mutate({ membroUid: membro.uid, recebeNotificacoes: novoValor }, { onError: () => setRecebeNotificacoes(!novoValor) });
          }}
        />
      </label>
      {podeMudarPapel && (
        <button type="button" onClick={() => setRemovendo(true)} className={classes.botaoPerigoSuave}>
          <Icone nome="lixeira" tamanho={18} />
          {textos.familia.removerDaFamilia}
        </button>
      )}
    </JanelaDeConfirmacao>
  );
}

const gruposDeAcesso: { nome: string; itens: Permissao[] }[] = [
  { nome: "Lançamentos", itens: ["lancar", "editar", "pagar", "estornar", "restaurar"] },
  { nome: "Contas e transferências", itens: ["contas", "renomear", "transferir", "estornarTransferencia", "ajustar"] },
  { nome: "Contas fixas", itens: ["fixos", "editarFixos"] },
  { nome: "Cartões e faturas", itens: ["cartoes", "editarCartoes", "comprar", "conferir", "faturas", "estornarFatura", "tetos"] },
  { nome: "Metas", itens: ["metas", "editarMetas", "resgatar"] },
  ...(import.meta.env.VITE_CAJU_IA === "sim" ? [{ nome: "Assistente da Caju", itens: ["ia"] as Permissao[] }] : []),
  { nome: "Exportação", itens: ["exportar"] },
];
const todas = gruposDeAcesso.flatMap(grupo => grupo.itens);
const perfis: { nome: string; itens: Permissao[] }[] = [
  { nome: "Dia a dia", itens: ["lancar", "editar", "comprar"] },
  { nome: "Pagamentos", itens: ["pagar", "conferir", "faturas"] },
  { nome: "Planejamento", itens: ["fixos", "editarFixos", "metas", "editarMetas", "tetos"] },
];

function Permissoes({ valores, mudar }: { valores: Permissao[]; mudar: (p: Permissao[]) => void }) {
  const { permissoes } = useTextos();
  const leitura = valores.length === 0;
  return <div className="grid min-w-0 gap-3">
    <label className={classes.cartaoFino + " flex min-h-12 items-center gap-3 font-semibold"}>
      <input type="radio" className="size-5" checked={leitura} onChange={() => mudar([])} />
      Somente ver
    </label>
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-2 font-semibold">Edição e outras ações</legend>
      <p className={classes.ajudaDoCampo}>Cada perfil substitui as escolhas anteriores. Dia a dia permite registrar compras e lançamentos. Pagamentos permite confirmar baixas.</p>
      <div className="flex flex-wrap gap-2 text-sm">
        {perfis.map(({ nome, itens }) => {
          const ativo = valores.length === itens.length && itens.every(p => valores.includes(p));
          return <button key={nome} type="button" aria-pressed={ativo}
            className={ativo ? classes.botaoPrimario : classes.botaoSecundario}
            onClick={() => mudar([...itens])}>{nome}</button>;
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between">
        <button type="button" className={classes.linkDeAcao} disabled={valores.length === todas.length}
          onClick={() => mudar([...todas])}>Selecionar todas</button>
        <button type="button" className={classes.linkDeAcao} disabled={leitura}
          onClick={() => mudar([])}>Remover todas</button>
      </div>
      <p role="status" className={classes.textoPequenoSuave}>
        {valores.length} de {todas.length} permissões
        {valores.includes("ia") && " · Inclui acesso à IA"}
        {valores.includes("exportar") && " · Inclui exportação de dados"}
      </p>
      {valores.includes("exportar") && <p className={classes.alertaDeAtencao}>Este acesso permite baixar todo o histórico financeiro da família.</p>}
      {!leitura && valores.length <= 5 && <p className={classes.ajudaDoCampo}>{valores.map(p => permissoes[p]).join(" · ")}</p>}
      <div className="divide-y divide-borda">
        {gruposDeAcesso.map(({ nome, itens }) => (
          <details key={nome}>
            <summary className="cursor-pointer py-3 text-sm font-semibold">
              {nome} · {itens.filter(p => valores.includes(p)).length}/{itens.length}
            </summary>
            {itens.map(p => (
              <label key={p} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-1 text-sm">
                {permissoes[p]}
                <input type="checkbox" className="size-5 shrink-0" checked={valores.includes(p)}
                  onChange={e => mudar(e.target.checked ? [...valores, p] : valores.filter(v => v !== p))} />
              </label>
            ))}
          </details>
        ))}
      </div>
    </fieldset>
  </div>;
}

function Convites() {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const convites = useConvites({ familiaId: familia.id, ativo: true });
  const gerar = useGerarConvite({ familiaId: familia.id });
  const [permissoes, setPermissoes] = useState<Permissao[]>([]);
  const [recebeNotificacoes, setRecebeNotificacoes] = useState(true);
  const [codigoNovo, setCodigoNovo] = useState<string | null>(null);
  const lista = [...(convites.data ?? [])].sort((a, b) => Number(b.codigo === codigoNovo) - Number(a.codigo === codigoNovo));

  return (
    <section className="flex flex-col gap-3">
      <h2 className={classes.tituloDaSecaoSemMargem}>{textos.familia.convidarAlguem}</h2>
      <p className={classes.textoSuave}>{textos.familia.explicacaoDoConvite}</p>
      <fieldset disabled={gerar.isPending} className="min-w-0">
        <Permissoes valores={permissoes} mudar={setPermissoes} />
      </fieldset>
      <label className="flex items-center justify-between gap-3">
        <span>{textos.familia.recebeNotificacoes}</span>
        <input type="checkbox" disabled={gerar.isPending} checked={recebeNotificacoes} onChange={(evento) => setRecebeNotificacoes(evento.target.checked)} />
      </label>
      <button
        type="button"
        disabled={gerar.isPending}
        onClick={() =>
          gerar.mutate({ permissoes, papel: permissoes.length ? "editor" : "leitor", recebeNotificacoes }, { onSuccess: (convite) => { setCodigoNovo(convite.codigo); setPermissoes([]); }, onError: (erro) => mostrarAviso({ texto: erro.message }) })
        }
        className={`${classes.botaoPrimario} h-12`}
      >
        <Icone nome="convite" tamanho={18} />
        {gerar.isPending ? textos.familia.gerando : textos.familia.gerarConvite}
      </button>
      {lista.length > 0 && (
        <>
          <h3 className={`${classes.tituloDaSecaoSemMargem} mt-2`}>{textos.familia.convitesAtivos}</h3>
          <ul className="flex flex-col gap-2">
            {lista.map((convite) => (
              <CartaoDeConvite key={convite.codigo} convite={convite} novo={convite.codigo === codigoNovo} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function CartaoDeConvite({ convite, novo }: { convite: Convite; novo: boolean }) {
  const textos = useTextos();
  const { familia, mostrarAviso } = useFamiliaAtual();
  const cancelar = useCancelarConvite({ familiaId: familia.id });
  const [excluindo, setExcluindo] = useState(false);
  const link = `${window.location.origin}/convite/${convite.codigo}`;

  async function copiar({ texto, aviso }: { texto: string; aviso: string }) {
    try {
      await navigator.clipboard.writeText(texto);
      mostrarAviso({ texto: aviso });
    } catch {
      mostrarAviso({ texto: textos.familia.naoFoiPossivelCopiar });
    }
  }

  async function compartilhar() {
    if (!navigator.share) {
      await copiar({ texto: link, aviso: textos.familia.linkCopiado });
      return;
    }
    try {
      await navigator.share({ title: textos.geral.nomeDoApp, text: textos.familia.textoDoCompartilhamento(familia.nome), url: link });
    } catch (erro) {
      if ((erro as Error).name !== "AbortError") mostrarAviso({ texto: textos.familia.naoFoiPossivelCompartilhar });
    }
  }

  return (
    <li className={`${classes.itemDeLista} flex flex-col gap-3 p-4 ${novo ? "ring-2 ring-destaque" : ""}`}>
      {novo && <p className="text-sm font-semibold text-destaque-claro">{textos.familia.conviteGerado}</p>}
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-lg tracking-widest">{convite.codigo}</span>
        <span className={`text-right ${classes.textoPequenoSuave}`}>
          {convite.papel === "leitor" ? "Somente ver" : textos.papeis[convite.papel]}
          {convite.permissoes?.length ? <span className="block">{convite.permissoes.length} permissões{convite.permissoes.includes("exportar") && " · Inclui exportação"}</span> : null}
          {!convite.recebeNotificacoes && <span className="block">{textos.familia.semNotificacoes}</span>}
        </span>
      </div>
      <p className={`break-all ${classes.textoPequenoSuave}`}>{link}</p>
      <p className={classes.textoPequenoSuave}>{textos.familia.valeAte(formatarDataEHora({ instante: convite.expiraEm }))}</p>
      <button type="button" onClick={compartilhar} className={classes.botaoPrimario}>
        <Icone nome="compartilhar" tamanho={18} />
        {textos.familia.compartilhar}
      </button>
      <div className="flex gap-2">
        <button type="button" onClick={() => copiar({ texto: link, aviso: textos.familia.linkCopiado })} className={`${classes.botaoSecundario} flex-1 text-sm`}>
          <Icone nome="copiar" tamanho={18} />
          {textos.familia.copiarLink}
        </button>
        <button
          type="button"
          onClick={() => copiar({ texto: convite.codigo, aviso: textos.familia.codigoCopiado })}
          className={`${classes.botaoSecundario} flex-1 text-sm`}
        >
          <Icone nome="copiar" tamanho={18} />
          {textos.familia.copiarCodigo}
        </button>
      </div>
      <button type="button" onClick={() => setExcluindo(true)} className={`${classes.botaoPerigoSuave} text-sm`}>
        <Icone nome="lixeira" tamanho={18} />
        {textos.familia.excluirConvite}
      </button>
      {excluindo && (
        <JanelaDeConfirmacao
          titulo={textos.familia.excluirConvite}
          texto={textos.familia.confirmarExcluirConvite}
          rotuloDeConfirmar={textos.geral.excluir}
          aoConfirmar={() =>
            cancelar.mutate(
              { codigo: convite.codigo },
              {
                onSuccess: () => {
                  mostrarAviso({ texto: textos.familia.conviteExcluido });
                  setExcluindo(false);
                },
              },
            )
          }
          aoCancelar={() => {
            cancelar.reset();
            setExcluindo(false);
          }}
          ocupado={cancelar.isPending}
          podeConfirmar
          perigosa
          erro={cancelar.error?.message ?? null}
        />
      )}
    </li>
  );
}

function ZonaDeSaida() {
  const textos = useTextos();
  const { familia, escolherFamilia } = useFamiliaAtual();
  const navegar = useNavigate();
  const usuario = useUsuarioAtual();
  const familias = useFamilias();
  const sair = useRemoverMembro({ familiaId: familia.id });
  const excluir = useExcluirFamilia({ familiaId: familia.id });
  const [confirmando, setConfirmando] = useState(false);
  const [nomeDigitado, setNomeDigitado] = useState("");
  const ehDono = familia.papel === "dono";
  const meuUid = usuario.data?.uid;
  const proximaFamilia = (familias.data ?? []).find((item) => item.id !== familia.id);
  const { localidade } = textos.formato;
  const nomeConfere = nomeDigitado.trim().toLocaleLowerCase(localidade) === familia.nome.trim().toLocaleLowerCase(localidade);

  function irParaOutraFamilia() {
    if (proximaFamilia) escolherFamilia(proximaFamilia.id);
    navegar("/", { replace: true });
  }

  return (
    <section className="mt-4 border-t border-borda pt-4">
      <button type="button" onClick={() => setConfirmando(true)} className={`${classes.botaoPerigoSuave} h-12 w-full`}>
        <Icone nome={ehDono ? "lixeira" : "sair"} tamanho={18} />
        {ehDono ? textos.familia.excluirFamilia : textos.familia.sairDaFamilia}
      </button>
      {confirmando && (
        <JanelaDeConfirmacao
          titulo={ehDono ? textos.familia.excluirFamilia : textos.familia.sairDaFamilia}
          texto={ehDono ? textos.familia.confirmarExcluir(familia.nome) : textos.familia.confirmarSair(familia.nome)}
          rotuloDeConfirmar={ehDono ? textos.geral.excluir : textos.familia.sair}
          aoConfirmar={() =>
            ehDono
              ? excluir.mutate({ nome: nomeDigitado }, { onSuccess: irParaOutraFamilia })
              : meuUid && sair.mutate({ membroUid: meuUid, saindo: true }, { onSuccess: irParaOutraFamilia })
          }
          aoCancelar={() => {
            excluir.reset();
            sair.reset();
            setConfirmando(false);
            setNomeDigitado("");
          }}
          ocupado={excluir.isPending || sair.isPending}
          podeConfirmar={ehDono ? nomeConfere : Boolean(meuUid)}
          perigosa
          erro={(excluir.error ?? sair.error)?.message ?? null}
        >
          {ehDono && (
            <input
              value={nomeDigitado}
              onChange={(evento) => setNomeDigitado(evento.target.value)}
              aria-label={textos.familia.nomeDaFamilia}
              placeholder={familia.nome}
              autoComplete="off"
              className={classes.campo}
            />
          )}
        </JanelaDeConfirmacao>
      )}
    </section>
  );
}
