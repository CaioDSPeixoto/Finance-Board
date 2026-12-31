# Evolução 1.9.0 a 1.9.3

## 1.9.0 · Início

O ritmo diário divide o saldo livre não negativo pelos dias até o próximo mês, incluindo hoje, arredondado para baixo em centavos. A comparação usa despesas por vencimento e só consulta o plano quando aberta. Prioridade da Caju por ordem de urgência: atrasos, caixa insuficiente hoje, déficit mensal, vencimentos de hoje e da semana. O saldo projetado permanece separado do valor livre.

## 1.9.1 · Planejamento

O calendário destaca o menor saldo entre os meses e detalha últimas parcelas, liberação de limite após quitação e previsto versus realizado por vencimento. Não há congelamento do orçamento original. São os valores registrados e as baixas, incluindo parciais. Férias permitem informar adicional líquido e gasto. Alterações salariais usam a diferença mensal. Simulações são temporárias. Para registrar o adicional, use Entrada → Férias.

## 1.9.2 · Cartões

O calendário usa os dias configurados, com ajuste em meses curtos. O dia após o fechamento é uma estimativa. Selecione até 12 CSV ou OFX de um cartão, expanda e confirme cada fatura. Arquivos com sequências de movimentos idênticas impedem a revisão do lote. Sobreposições e cobranças mensais semelhantes geram avisos, sem criar assinaturas. A conciliação de cada mês continua verificando compras existentes. Aplique uma categoria corrigida às demais linhas do estabelecimento sem sobrescrever escolhas manuais. A memória local continua opcional.

## 1.9.3 · Simulador

A data deve estar nos 12 meses do plano. O saldo inicial exclui reservas. Compromissos vencidos entram hoje. O cenário conservador desconsidera entradas pendentes, o realista adia cada uma sete dias por hipótese e o otimista usa o vencimento. Nenhum inclui entradas já atrasadas. A API expõe as datas e valores em aberto no plano da família. Atualize a API antes da interface.

O saldo é de fim de dia. Não prevê a ordem intradiária, juros da loja ou mudanças de limite. A simulação compara o preço com desconto e o total no crédito, mantendo o mesmo custo total entre prazos. Cada cartão debita no vencimento estimado. Parcelas além do horizonte impedem a recomendação. O simulador considera limites atuais, tetos e divisão entre dois cartões. Não grava compras.

## Validação local

Auth e Firestore emulados no projeto demo-finance-board. Conta fictícia, salário de R$ 4.200, aluguel de R$ 1.100, saldo inicial de R$ 2.450,50, dois cartões com compras parceladas. Edge em 390 × 844 e 1366 × 844. Inspeção visual de Início com comparação, prévia de férias, calendário, revisão de arquivos e comparação de parcelas, sem transbordamento horizontal nesses recortes.

Dois CSV sintéticos de meses consecutivos sinalizaram possível assinatura. Dois arquivos iguais foram bloqueados. Confirmação individual de R$ 32,90 no cartão Azul. Antes dessa importação, o simulador mostrou R$ 1.350,50 em 30/12 nos cenários conservador e realista e R$ 5.550,50 no otimista. Compra de R$ 2.000 com desconto de 10% à vista. Sem testes unitários ou acesso ao Firebase de produção.

As quatro etapas estão consolidadas na versão local 1.9.3.

A reimportação reconheceu a compra já registrada e deixou R$ 0,00 selecionado. Após incluir a fatura vencida, a projeção realista passou de R$ 1.317,60 em 30/12 para R$ 5.517,60 em 08/01. TypeScript da API e web, build Vite, verificação de versão e git diff --check passaram. Avisos do Vite sobre pacotes acima de 500 kB e imports sem extensão na futura configuração nativa. Não foram validados dispositivos físicos nem todas as combinações de bancos e OFX.
