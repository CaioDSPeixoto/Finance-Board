import { Fala } from "../componentes/Radical";
import { useState, type ReactNode } from "react";
import { useValoresOcultos } from "../api/usuario";
import { useFatura, useLancamentos, type Cartao } from "../api/financeiro";
import { useFamiliaAtual } from "../contexto/familia";
import { deslocarMes } from "../utilidades/datas";
import { useFrequenciaDaCaju } from "./PreferenciasDaCaju";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";

export function AvisoDaCaju({children,atencao=false}:{children:ReactNode;atencao?:boolean}){
  const modo=useFrequenciaDaCaju();
  const privado=useValoresOcultos();
  if(modo==="manual" || privado)return null;
  return <aside role="status" className="flex min-w-0 items-center gap-2 rounded-2xl bg-destaque-fundo p-3 text-sm">
    <ExpressaoDaCaju pequena tipo={atencao?"pensando":"livro"}/>
    <div className="min-w-0 break-words"><Fala tom={atencao?"aviso":"dica"}/>{children}</div>
  </aside>;
}

export function ConferirRepeticao({titulo,valor,data,tipo,cartao,parcelas}:{
  titulo:string;valor:number;data:string;tipo:string;cartao?:Cartao;parcelas:number
}){
  const {familia}=useFamiliaAtual();
  const modo=useFrequenciaDaCaju();
  const privado=useValoresOcultos();
  const [dispensado,dispensar]=useState("");
  const nome=titulo.trim().toLocaleLowerCase("pt-BR");
  const ativo=!!data && valor>0 && nome.length>=3 && !privado && modo!=="manual";
  const mes=data.slice(0,7);
  const fechamento=cartao && mes?deslocarMes({mes,deslocamento:Number(Number(data.slice(8))>cartao.diaDeFechamento)}):mes;
  const lista=useLancamentos({familiaId:familia.id,mes,enabled:ativo && !cartao});
  const fatura=useFatura({familiaId:familia.id,mes:fechamento,cartaoId:cartao?.id??"",enabled:ativo && !!cartao});
  const mesmoNome=(s?:string|null)=>s?.trim().toLocaleLowerCase("pt-BR")===nome;
  const repetido=cartao?fatura.data?.itens.some(i=>i.tipo==="despesa" && i.competencia===data && mesmoNome(i.titulo) && i.valorCentavos===Math.ceil(valor/parcelas)):
    lista.data?.some(i=>i.tipo===tipo && i.vencimento===data && mesmoNome(i.titulo) && i.valorCentavos===valor);
  const chave=[tipo,nome,data,valor,cartao?.id,parcelas].join("|");
  if(!ativo || !repetido || dispensado===chave)return null;
  return <AvisoDaCaju atencao>Já existe um registro com esta descrição, data e valor. Confira antes de salvar.
    <button type="button" className="block py-2 font-bold underline" onClick={()=>dispensar(chave)}>É outro lançamento</button>
  </AvisoDaCaju>;
}
