import { useLayoutEffect, useRef, useState } from "react";
import { usePreferencias } from "../api/usuario";

const falas = {
  dica: ["😈 Abre o olho, seu desastre ambulante.", "🖕 Acorda, herdeiro de boleto!", "🔥 Presta atenção nessa porra.", "🙄 Lá vou eu salvar tua bunda de novo.", "😤 Escuta aqui, magnata do Pix.", "💸 Ô milionário de centavos, olha isso.", "🤬 Pelo amor do meu limite, criatura!", "👀 Te liga, gênio das decisões duvidosas."],
  cartoes: ["💳 Limite não é salário, seu animal.", "🔥 Cartão não é varinha mágica, porra.", "😈 Seu banco já te ama demais.", "🙄 Alô, terror da maquininha.", "💳 Olha a fatura, mestre do crédito.", "🖕 Essa é pro rotativo."],
  aviso: ["😤 Confere essa merda.", "👀 Olha aqui, distraído.", "🔥 Antes que dê ruim…", "😈 Não mete o louco.", "🚨 Atenção, vacilão!", "🙄 Vai fingir que não viu?", "💥 Não me inventa moda.", "🤨 Tem certeza, criatura?"],
  lembrete: ["⏰ Acorda, porra!", "🔔 Lembra disso, cabeça de vento?", "😈 Eu voltei pra te azucrinar.", "🚨 Ô sumido, olha a agenda.", "🤬 Não deixa essa merda passar.", "👀 Abre os dois olhos, criatura.", "📆 Teu calendário pediu socorro.", "😤 Ignorar não faz sumir."],
  festa: ["🥳 Comemora, porra!", "😈 Hoje até eu tô de bom humor.", "🎉 Festa sim, falência não!", "🍾 Brinda aí, seu peste!", "🔥 Solta o confete, segura o cartão.", "🎊 Faz barulho, caramba!", "💃 Rebola, mas não parcela a festa.", "🥂 Um brinde ao caos organizado!"],
  conquista: ["🏆 Mandou bem pra cacete!", "😈 Até que enfim me deu orgulho.", "🥇 Olha o desgraçado brilhando!", "🔥 Calou minha boca, parabéns!", "👏 Toma teu aplauso, peste.", "💪 Arrebentou, porra!", "🤘 Hoje eu tiro o chapéu.", "🏅 Respeita esse monstro!"],
  missao: ["🎯 Bora, sem migué.", "😈 Duvido que você encare.", "🏁 Sai do sofá, criatura.", "💥 Mostra serviço, caramba!", "🔥 Quero ver fazer.", "🙄 Vai ficar só olhando?"],
  guia: ["👉 Vem cá, criatura.", "🧭 Não se perde, porra.", "👀 Olha onde clica.", "😈 Cola comigo.", "🤘 Se liga nessa.", "🎓 Aula grátis, aproveita."],
  feito: ["🤘 Boa, peste!", "😏 Viu? Nem doeu.", "🔥 Aí sim, porra!", "😈 Fez bonito.", "👏 Tá aprendendo!", "💪 É disso que eu tô falando.", "💥 Tá feito, caramba!", "😎 Até que mandou bem."],
  espera: ["Carregando, apressadinho…", "Calma, porra…", "Pera aí, criatura…", "Já vai, cacete…", "Um segundo, peste…", "Tô trabalhando, caramba…"],
};

export function useRadical() {
  return usePreferencias({ativo:false}).data?.radical === true;
}

type Tom = keyof typeof falas;
const indices = new Map<Tom,number>();
function Frase({tom}:{tom:Tom}) {
  const lista = falas[tom];
  const [texto, definir] = useState("");
  const sorteado = useRef(false);
  useLayoutEffect(()=>{
    if (sorteado.current) return;
    sorteado.current = true;
    const i = indices.get(tom) ?? Math.floor(Math.random()*lista.length);
    indices.set(tom,(i+1)%lista.length);
    definir(lista[i]!);
  },[tom,lista]);
  return <>{texto} </>;
}

export function Fala({tom="dica",normal=null}:{tom?:Tom;normal?:string|null}) {
  return useRadical() ? <Frase key={tom} tom={tom}/> : <>{normal}</>;
}

export function IconeCaju({classe,arte="brava"}:{classe:string;arte?:"brava"|"deboche"|"aviso"|"trofeu"}) {
  return <img src={useRadical()?"/caju-"+arte+".png":"/caju-64.png"} className={classe} alt=""/>;
}
