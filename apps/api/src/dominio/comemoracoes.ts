// Dia civil da família. As mensagens também aparecem na tela bloqueada.
const datas:Record<string,string>={
  "01-01":"Feliz Ano Novo! Que cada pequena conquista aproxime você dos seus sonhos.",
  "05-01":"Feliz Dia do Trabalho! Hoje a Caju celebra o seu esforço.",
  "10-31":"Dia Mundial da Poupança! A Caju celebra cada passo, por menor que seja.",
  "12-25":"Feliz Natal! Que o dia seja cheio de carinho e bons encontros.",
  "12-31":"Boas festas! A Caju deseja uma virada de ano cheia de esperança."
};

export function comemoracao(hoje:string) {
  return datas[hoje.slice(5)];
}
