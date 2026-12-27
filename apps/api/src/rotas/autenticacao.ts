import { removerDispositivos } from "../servicos/push.ts";
import { obterConfiguracao } from "../configuracao.ts";
import { enderecoAuth } from "../autenticacao.ts";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { criarSessaoComEmailESenha, validarSessao } from "../autenticacao.ts";
import { esquemaDadosDoCadastro, esquemaRespostaDoCadastro } from "../esquemas-financeiro.ts";
import { esquemaDadosDaRecuperacaoDaConta, esquemaDadosDeEntrada, esquemaRespostaDeUsuario } from "../esquemas.ts";
import { obterAutenticacao } from "../firebase.ts";
import { JANELA_DO_LIMITE_PUBLICO_EM_MINUTOS, LIMITE_DE_TENTATIVAS_PUBLICAS_POR_HORA } from "../dominio/tipos.ts";
import { ErroDeNegocio } from "../erros.ts";
import { obterOrigemDaRequisicao, type AmbienteDaRequisicao } from "../middlewares.ts";
import { cadastrarComConvite } from "../servicos/convites.ts";
import { exigirDentroDoLimite, exigirDentroDoLimitePorConta } from "../servicos/limiteDeTentativas.ts";
import { montarUsuario } from "../servicos/usuarios.ts";
import { apagarCookieDeSessao, gravarCookieDasChaves, gravarCookieDeSessao } from "../sessao.ts";
import { abrirChavesNoLogin, abrirChavesPelaRecuperacao } from "../servicos/chavesDoUsuario.ts";
import { ESPERA_DEPOIS_DE_REVOGAR_EM_MS, trocarSenhaComAsChaves } from "../servicos/preferencias.ts";
import { respostaDeErro } from "./comum.ts";

const MAXIMO_DE_RECUPERACOES_POR_CONTA_POR_HORA = 3;
const JANELA_DA_RECUPERACAO_EM_MINUTOS = 60;
const rotaDeEntrada = createRoute({
  method: "post",
  path: "/api/auth/entrar",
  tags: ["Autenticação"],
  summary: "Entra com e-mail e senha e cria a sessão (cookie)",
  request: { body: { required: true, content: { "application/json": { schema: esquemaDadosDeEntrada } } } },
  responses: {
    200: { description: "Sessão criada", content: { "application/json": { schema: esquemaRespostaDeUsuario } } },
    400: respostaDeErro,
    401: respostaDeErro,
    403: respostaDeErro,
    429: respostaDeErro,
    502: respostaDeErro,
  },
});

const rotaDeCadastro = createRoute({
  method: "post",
  path: "/api/auth/cadastrar",
  tags: ["Autenticação"],
  summary: "Cria a conta com um convite válido, entra na família do convite e já abre a sessão",
  request: { body: { required: true, content: { "application/json": { schema: esquemaDadosDoCadastro } } } },
  responses: {
    201: { description: "Conta criada", content: { "application/json": { schema: esquemaRespostaDoCadastro } } },
    400: respostaDeErro,
    403: respostaDeErro,
    404: respostaDeErro,
    409: respostaDeErro,
    429: respostaDeErro,
    502: respostaDeErro,
  },
});

const rotaDeRecuperacao = createRoute({
  method: "post",
  path: "/api/auth/recuperar",
  tags: ["Autenticação"],
  summary: "Troca a senha esquecida usando o nome do responsável escolhido no cadastro e já abre a sessão",
  request: { body: { required: true, content: { "application/json": { schema: esquemaDadosDaRecuperacaoDaConta } } } },
  responses: {
    200: { description: "Senha trocada e sessão criada", content: { "application/json": { schema: esquemaRespostaDeUsuario } } },
    400: respostaDeErro,
    403: respostaDeErro,
    429: respostaDeErro,
    502: respostaDeErro,
  },
});
const rotaDeSaida = createRoute({
  method: "post",
  path: "/api/auth/sair",
  tags: ["Autenticação"],
  summary: "Encerra a sessão deste aparelho",
  responses: { 204: { description: "Sessão encerrada" }, 403: respostaDeErro },
});

const rotaDeSaidaEmTodosOsAparelhos = createRoute({
  method: "post",
  path: "/api/auth/sair-em-todos",
  tags: ["Autenticação"],
  summary: "Encerra as sessões de todos os aparelhos",
  security: [{ cookieDeSessao: [] }],
  responses: { 204: { description: "Sessões encerradas" }, 401: respostaDeErro, 403: respostaDeErro },
});

const rotaDoUsuarioAtual = createRoute({
  method: "get",
  path: "/api/eu",
  tags: ["Autenticação"],
  summary: "Dados do usuário da sessão",
  security: [{ cookieDeSessao: [] }],
  responses: {
    200: { description: "Usuário da sessão", content: { "application/json": { schema: esquemaRespostaDeUsuario } } },
    401: respostaDeErro,
  },
});

export const rotasDeAutenticacao = new OpenAPIHono<AmbienteDaRequisicao>()
  .openapi(rotaDeEntrada, async (contexto) => {
    const { email, senha } = contexto.req.valid("json");
    const origem = obterOrigemDaRequisicao({ cabecalho: nome => contexto.req.header(nome) });
    await exigirDentroDoLimite({ acao: "login", origem, maximo: 60, janelaEmMinutos: 15 });
    await exigirDentroDoLimitePorConta({ acao: "login_email", conta: email.toLowerCase(), maximo: 12, janelaEmMinutos: 15 });
    const cookieDeSessao = await criarSessaoComEmailESenha({ email: email.toLowerCase(), senha });
    const usuarioDaSessao = await validarSessao({ cookieDeSessao, verificarRevogacao: false });
    const chavePrivada = await abrirChavesNoLogin({ uid: usuarioDaSessao.uid, senha });
    gravarCookieDeSessao({ contexto, valor: cookieDeSessao });
    gravarCookieDasChaves({ contexto, uid: usuarioDaSessao.uid, chavePrivada });
    return contexto.json({ usuario: await montarUsuario({ usuarioDaSessao }) }, 200);
  })
  .openapi(rotaDeCadastro, async (contexto) => {
    const { email, senha, codigo, recuperacao } = contexto.req.valid("json");
    await exigirDentroDoLimite({
      acao: "convite_publico",
      origem: obterOrigemDaRequisicao({ cabecalho: (nome) => contexto.req.header(nome) }),
      maximo: LIMITE_DE_TENTATIVAS_PUBLICAS_POR_HORA,
      janelaEmMinutos: JANELA_DO_LIMITE_PUBLICO_EM_MINUTOS,
    });
    const emailNormalizado = email.toLowerCase();
    const { familia, chavePrivada } = await cadastrarComConvite({ email: emailNormalizado, senha, codigo, recuperacao });
    try {
      const cookieDeSessao = await criarSessaoComEmailESenha({ email: emailNormalizado, senha });
      const usuarioDaSessao = await validarSessao({ cookieDeSessao, verificarRevogacao: false });
      const usuario = await montarUsuario({ usuarioDaSessao });
      gravarCookieDeSessao({ contexto, valor: cookieDeSessao });
      gravarCookieDasChaves({ contexto, uid: usuarioDaSessao.uid, chavePrivada });
      return contexto.json({ usuario, familia: familia ?? undefined }, 201);
    } catch (erro) {
      console.error(JSON.stringify({ nivel: "erro", tipo: "sessao_apos_cadastro", codigo: erro instanceof ErroDeNegocio ? erro.codigo : ((erro as { code?: string }).code ?? (erro as Error).name) }));
      throw new ErroDeNegocio({
        codigo: "conta_criada_sem_sessao",
        mensagem: familia ? "Sua conta foi criada e você já está na família. Entre com o seu e-mail e senha." : "Sua conta foi criada. Entre com o seu e-mail e senha.",
        status: 502,
      });
    }
  })
  .openapi(createRoute({
    method: "post", path: "/api/auth/solicitar-recuperacao",
    request: { body: { required: true, content: { "application/json": { schema: z.object({ email: z.email().max(254) }) } } } },
    responses: { 204: { description: "Solicitação recebida" }, 429: respostaDeErro, 503: respostaDeErro },
  }), async contexto => {
    const email = contexto.req.valid("json").email.toLowerCase();
    const origem = obterOrigemDaRequisicao({ cabecalho: nome => contexto.req.header(nome) });
    await exigirDentroDoLimite({ acao: "enviar_link", origem, maximo: 15, janelaEmMinutos: 60 });
    await exigirDentroDoLimitePorConta({ acao: "enviar_link_email", conta: email, maximo: 3, janelaEmMinutos: 60 });
    const config = obterConfiguracao();
    const resposta = await fetch(enderecoAuth("sendOobCode", config.chaveWebFirebase), {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ requestType: "EMAIL_SIGNIN", email, canHandleCodeInApp: true,
        continueUrl: config.origemPermitida + "/recuperar" }),
    });
    if (!resposta.ok) throw new ErroDeNegocio({ codigo: "envio_indisponivel", mensagem: "Não foi possível enviar o link de recuperação.", status: 503 });
    return contexto.body(null, 204);
  })
  .openapi(rotaDeRecuperacao, async (contexto) => {
    const { email, nomeDoResponsavel, novaSenha, codigoDoEmail } = contexto.req.valid("json");
    await exigirDentroDoLimite({
      acao: "recuperar_conta",
      origem: obterOrigemDaRequisicao({ cabecalho: (nome) => contexto.req.header(nome) }),
      maximo: LIMITE_DE_TENTATIVAS_PUBLICAS_POR_HORA,
      janelaEmMinutos: JANELA_DO_LIMITE_PUBLICO_EM_MINUTOS,
    });
    const emailNormalizado = email.toLowerCase();
    await exigirDentroDoLimitePorConta({
      acao: "recuperar_conta_por_email",
      conta: emailNormalizado,
      maximo: MAXIMO_DE_RECUPERACOES_POR_CONTA_POR_HORA,
      janelaEmMinutos: JANELA_DA_RECUPERACAO_EM_MINUTOS,
    });
    const autenticacao = obterAutenticacao();
    const conta = await autenticacao.getUserByEmail(emailNormalizado).catch(() => null);
    const verificacao = await fetch(enderecoAuth("signInWithEmailLink", obterConfiguracao().chaveWebFirebase), {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ email: emailNormalizado, oobCode: codigoDoEmail }),
    });
    if (!conta || conta.disabled || !verificacao.ok || (await verificacao.json() as { localId?: string }).localId !== conta.uid) {
      throw new ErroDeNegocio({ codigo: "recuperacao_invalida", mensagem: "Confira os dados ou solicite um novo link.", status: 400 });
    }
    const chavePrivada = await abrirChavesPelaRecuperacao({ uid: conta.uid, nomeDoResponsavel });
    if (!chavePrivada) throw new ErroDeNegocio({ codigo: "recuperacao_invalida", mensagem: "Confira os dados ou solicite um novo link.", status: 400 });
    await trocarSenhaComAsChaves({ uid: conta.uid, chavePrivada, novaSenha });
    await autenticacao.revokeRefreshTokens(conta.uid);
    await removerDispositivos(conta.uid);
    console.info(JSON.stringify({ nivel: "info", tipo: "conta_recuperada", uid: conta.uid }));
    await new Promise((resolver) => setTimeout(resolver, ESPERA_DEPOIS_DE_REVOGAR_EM_MS));
    const cookieDeSessao = await criarSessaoComEmailESenha({ email: emailNormalizado, senha: novaSenha });
    const usuarioDaSessao = await validarSessao({ cookieDeSessao, verificarRevogacao: false });
    gravarCookieDeSessao({ contexto, valor: cookieDeSessao });
    gravarCookieDasChaves({ contexto, uid: usuarioDaSessao.uid, chavePrivada });
    return contexto.json({ usuario: await montarUsuario({ usuarioDaSessao }) }, 200);
  })
  .openapi(rotaDeSaida, (contexto) => {
    apagarCookieDeSessao(contexto);
    return contexto.body(null, 204);
  })
  .openapi(rotaDeSaidaEmTodosOsAparelhos, async (contexto) => {
    await obterAutenticacao().revokeRefreshTokens(contexto.get("usuario").uid);
    await removerDispositivos(contexto.get("usuario").uid);
    apagarCookieDeSessao(contexto);
    return contexto.body(null, 204);
  })
  .openapi(rotaDoUsuarioAtual, async (contexto) => contexto.json({ usuario: await montarUsuario({ usuarioDaSessao: contexto.get("usuario") }) }, 200));
