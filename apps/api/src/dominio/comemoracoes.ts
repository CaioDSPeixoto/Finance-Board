// Dia civil da família. O texto também aparece na tela bloqueada.
const datas:Record<string,string>={
  "01-01":"Feliz Ano Novo com boletos velhos! Que neste ano sobre mais dinheiro que mês.",
  "05-01":"Feliz Dia do Trabalho! Hoje até o dinheiro podia trabalhar um pouco por você.",
  "10-31":"Dia Mundial da Poupança! O único susto de hoje devia ser descobrir quanto você já guardou.",
  "12-25":"Feliz Natal! Que o presente venha do Papai Noel e não em 12 parcelas no cartão.",
  "12-31":"Boas festas! Na virada, pule sete ondas e, se der, aquela compra por impulso."
};

export function comemoracao(hoje:string) {
  return datas[hoje.slice(5)];
}

const frases=[
  "Os boletos não tiram férias. Ainda bem que a Caju também não!",
  "O calendário virou e o boleto já marcou presença.",
  "O dinheiro não fala, mas o extrato conta tudo.",
  "O Pix é rápido. A Caju prefere conferir antes de correr.",
  "A fatura tem memória de elefante. Ainda bem que você tem a Caju.",
  "O mês tem dias contados. O saldo agradece se os gastos também tiverem.",
  "O boleto é pontual. Deve ter um ótimo despertador.",
  "Meu carrinho de compras entrou de férias. A reserva agradeceu.",
  "O parcelamento é uma série. Confira quantos episódios ainda faltam.",
  "O desconto piscou pra mim. Pisquei de volta e fechei o aplicativo."
];

export function humorFinanceiro(data:string) {
  return frases[Math.floor(Date.parse(data+"T12:00:00Z")/86400000)%frases.length]!;
}
