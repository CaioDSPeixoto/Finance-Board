import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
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

const MAXIMO_DE_RECUPERACOES_POR_CONTA_POR_HORA = 5;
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
  .openapi(rotaDeRecuperacao, async (contexto) => {
    const { email, nomeDoResponsavel, novaSenha } = contexto.req.valid("json");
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
    const chavePrivada = await abrirChavesPelaRecuperacao({ uid: conta && !conta.disabled ? conta.uid : null, nomeDoResponsavel });
    if (!conta || !chavePrivada) {
      throw new ErroDeNegocio({ codigo: "recuperacao_invalida", mensagem: "Não foi possível recuperar a conta com esses dados.", status: 400 });
    }
    await trocarSenhaComAsChaves({ uid: conta.uid, chavePrivada, novaSenha });
    await autenticacao.revokeRefreshTokens(conta.uid);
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
    apagarCookieDeSessao(contexto);
    return contexto.body(null, 204);
  })
  .openapi(rotaDoUsuarioAtual, async (contexto) => contexto.json({ usuario: await montarUsuario({ usuarioDaSessao: contexto.get("usuario") }) }, 200));
