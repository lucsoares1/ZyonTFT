# Zyon TFT

## 0.17.39

Corrige a inicialização da leitura da loja quando o Windows tem um idioma de OCR instalado, mas a seleção automática pelo perfil do usuário falha. O Zyon passa a tentar o idioma já instalado para voltar a mostrar as badges.

## 0.17.38

Corrige o alinhamento da loja e a leitura do nível e do ouro. As badges de transição voltam a acompanhar o nível confirmado. O log local registra o reconhecimento inicial das cartas e falhas do leitor.

## 0.17.37

Set 19 como temporada principal, com catálogo atualizado e leitura da loja para os novos campeões. O overlay usa o modo integrado e abre seus menus centralizados. Login e cadastro redesenhados com a splash art do Sett clássico em alta resolução.

## 0.17.36

Diferencia as bandeiras da loja: verde para comprar, violeta para enviar à dupla e duas cores quando ambos precisam do campeão.

## 0.17.35

Novo visual do Zyon e do overlay, prévia do Set 19 com Blitz e MetaTFT, sincronização de comps pessoais e melhorias nas transições do tabuleiro. O Set 18 continua como padrão.

## 0.17.34

Corrige a posição horizontal da bandeirinha na loja usando as bordas reais de pelo menos três cartas, em vez de manter uma âncora deslocada. Preserva calibração manual, evita deslocar uma loja já alinhada e tenta novamente quando as cartas ainda estão carregando. Verificado com a captura fornecida e cenários de escala de 75% a 200%.

## 0.17.33

Novo overlay modular com resumo completo da comp e opção integrada, animação sincronizada, minimizar/expandir e seleção de campeões por custo e características. Marcações de compra independentes, Dupla com fluxo completo, itens individuais no hover e tooltips fora do elenco. Nova bandeirinha da loja, navegação lateral na seleção e alinhamento dos botões. Reposicionamento seguro após mudanças de monitor, resolução e escala; os ajustes de QA não acompanham o instalador.

## 0.17.32

Corrige a moldura da loja quando a detecção individual de bordas falha. Simplifica a escolha de comp no overlay com Usar comp direto no card, detalhes separados e busca sempre visível. Aumenta retratos e itens, ajusta as estrelas e mantém o elenco em uma única linha.

## 0.17.31

Corrige a reabertura do overlay pelo botão e atalho, verifica a versão mais recente antes de baixar e instalar e sincroniza alterações do planejador da dupla com as marcações da loja.

## 0.17.30

Corrige a rolagem nas quatro abas de Dados, mantém cabeçalhos e filtros acessíveis e padroniza Características, Itens e Aprimoramentos pelo visual de Campeões.

## 0.17.29

Corrige o compartilhamento do guia e das marcações da loja, restaura os overlays após Alt+Tab e recupera automaticamente o observador de foco do Windows.

## 0.17.28

Padronização visual preto/grafite e azul elétrico no app e overlay, consulta tática unificada com estatísticas PivotTFT e capacidade Riftbeast 10, bordas e badges táticas da loja e modo dupla, retratos e itens em linha única com popup de craft e 3 estrelas estilizadas.

## 0.17.27

Emblemas de tier S, A e B renovados conforme as referencias, com SVGs locais nitidos e acabamento compacto de escudo duplo.

## 0.17.26

Calibracao visual da loja com captura local, arraste, alcas e ajuste fino em pixels. Leitura e molduras acompanham a area salva, nivel com ajuste proprio e barras de rolagem estilizadas em todo o programa.

## 0.17.25

Planejador com recomendacoes de itens por campeao, alternativas comuns e radiantes correspondentes. Referencias de builds, sugestoes por funcao quando necessario e busca completa preservada.

## 0.17.24

Tela de duplas reorganizada com cartoes de amigos, convite para dupla explicito, estados de resposta, busca e solicitacoes separadas. Codigo de amigo compacto e remocao de amizade em menu proprio.

## 0.17.23

Banco de dados com filtros e colunas alinhados, caracteristicas compactas e retratos sem cortes em janelas menores. Acoes de planejar sempre visiveis no layout compacto.

## 0.17.22

Novo planejador: escolha campeões e estrelas clicando na casa, equipe itens no modal do campeão, mova peças com prévia no hexágono e desfaça alterações. Nova comp abre diretamente o novo fluxo.

## 0.17.21

Compras de transição acompanham o nível confirmado pelo OCR: peças de etapas anteriores deixam de ser marcadas e pedidas à dupla, preservando pedidos manuais, sinergias e equipe final.

## 0.17.20

Corrige molduras e badges deslocadas da loja, remove compras extras em comps pessoais e mantém a posição do overlay ao recolher e expandir.

## 0.17.19

Corrige molduras deslocadas da loja, limita compras de comps pessoais às escolhas do jogador e restaura o overlay na posição anterior ao recolher.

## 0.17.18

Corrige avisos de envio da dupla quando os apps detectam a partida em horários diferentes. Pedidos novos usam a próxima meta acima das cópias atuais, com contagem local atualizada no app e overlay. A barra superior de rodada (1-1 em diante) confirma o overlay sem depender da leitura de ouro; falhas temporárias não ocultam o painel. Novas partidas no mesmo processo limpam compras antigas preservando comp, pedidos e dupla.

## 0.17.17

Inter em todo o app, login, overlay e avisos da loja, com a fonte incluída no instalador. Controles das composições agrupados no cabeçalho; fundo neutro translúcido com opacidade discreta (3% normal, 7% ativo). Aprimoramentos dinâmicos corrigidos por composição, inclusive após editar o elenco, no app e overlay. Verificação do marcador do instalador estabilizada no Windows.

## 0.17.16

Fonte Inter em todo o programa, incluída no instalador para funcionar sem instalar fontes. Controles das composições agrupados no cabeçalho, em cinza translúcido e com seleção mais clara. Corrige os aprimoramentos dinâmicos de cada composição, inclusive após editar o elenco, no app e overlay. Estabiliza a verificação de expiração do marcador do instalador no Windows.

## 0.17.15

Corrige os aprimoramentos por composição, inclusive após editar o elenco, com recomendações atuais do PivotTFT no app e overlay. Reúne estilo (Fast 9, Slow roll), fixação no overlay e expansão em uma barra no cabeçalho do card, com espaço reservado para o nome e elenco abaixo.

## 0.17.14

Aprimoramentos do PivotTFT por build no app e overlay, preservando o guia-base depois de editar a composição. Catálogo atualizado periodicamente, sem restaurar o tabuleiro antigo. Filtro de aprimoramentos da comp corrigido no Banco de dados. Etiquetas Fast 9, Fast 8 e Slow roll alinhadas à direita dos cards.

## 0.17.13

Pedidos da dupla salvos automaticamente ao marcar um campeão e mudar a meta ou a prioridade, no app e no overlay, sem botão de confirmação. Proteção para alterações rápidas, cancelamentos e respostas atrasadas, com aviso de falha e opção de tentar novamente.

## 0.17.12

Dupla com pedidos avulsos e prioridades Normal, Alta e Urgente, sincronizados no app e overlay sem mudar a comp. Moldura roxa completa para enviar ao parceiro, com aviso Enviar urgente. Retratos quadrados e cards com enquadramento corrigido.

## 0.17.11

Pedidos avulsos na Dupla com prioridade Normal, Alta e Urgente, sem mudar a composição. Prioridades sincronizadas no app, overlay e loja do parceiro. Moldura roxa completa para enviar e azul/roxo quando ambos precisam.

## 0.17.10

Planejador do overlay reformulado com catálogo legível, edição de metas por peça e seleção de sinergias. Campeões, transições e sinergias destacados na loja são compartilhados com a dupla; a leitura associa as características ao campeão reconhecido sem uma segunda passagem de OCR. Proteção ao abrir durante a atualização evita carregar dependências incompletas. A publicação agora verifica todos os arquivos e dependências e testa o aplicativo extraído do próprio Setup, incluindo OCR offline e recuperação de instalação interrompida.

## 0.17.9

A dupla é desconectada ao desligar, reiniciar ou sair da sessão do Windows. Proteção contra falha de rede e queda de energia impede restaurar conexões antigas; ausência prolongada encerra a dupla após cerca de 2 minutos. Conta, amizade e comp são preservadas, assim como reaberturas rápidas do app. Inclui biblioteca de comps no overlay, aba Dupla apenas quando conectado e posição estável do botão ao recolher e expandir.

## 0.17.8

Troque comp diretamente no overlay pela nova aba Comps ou pelo nome no cabeçalho, com busca por composição ou campeão e preservação de nível, ouro e compras. A aba Dupla aparece apenas com uma dupla formada. O botão de recolher e expandir mantém a mesma posição na tela, inclusive após arrastar o painel pequeno.

## 0.17.7

Aviso de novas solicitações de amizade e convites fora da aba Duplas, contador de pendências e notificações do Windows. Modo só avisos da loja mantém leitura e medalhas com o painel encolhido. Arraste livremente o cabeçalho; a posição fica salva. O botão de trocar lado foi substituído pelo de encolher. Correção da piscada ao revalidar a mesma carta, preservando remoção rápida de unidades compradas e trocas da loja.

## 0.17.6 (não publicada)

Publicação cancelada; substituída pela0.17.7 com identificação de notificações do Windows completa.

Pedidos de amizade recebidos e convites agora têm aviso no app, contador e notificação do Windows. Novo modo só avisos da loja mantém OCR e medalhas com o painel encolhido. Arraste o cabeçalho para posicionar livremente, com posição salva; o botão de trocar lado foi substituído pelo de encolher. Corrigida a piscada do destaque ao revalidar a mesma carta, sem atrasar a remoção de cartas vazias ou a troca da loja.

## 0.17.5

Medalha e aviso unidos e alinhados acima da carta. Moldura de cristal acompanha as bordas originais, preserva as joias e mantém o topo completo nas unidades de custo 1. Destaques mais estáveis durante brilho e hover, com remoção imediata ao vender ou atualizar a loja e posição adaptada à janela do jogo.

## 0.17.4 (não publicada)

Publicação cancelada durante a revisão visual. Substituída pela versão 0.17.5.

## 0.17.3

Leitura da loja mais rápida com OCR nativo em lote, detecção visual de mudanças e medalhas atualizadas diretamente. Remove avisos antigos antes da leitura, preserva cartas repetidas e avisos de envio à dupla, sem novas dependências.

## 0.17.2

Corrige o overlay que desaparecia durante a partida após falhas temporárias na leitura de nível e ouro. Preserva Alt+Tab, compras e detecção real do fim da partida; adiciona diagnóstico de visibilidade.

## 0.17.1

Atualizações pelo aplicativo, preferências reorganizadas, planejador do overlay renovado com nomes alinhados e itens sem coluna vazia. Correção da publicação no Windows.

## 0.17.0

- Instalador para Windows com atualizações pelo próprio aplicativo.
- Aviso de versão nova, download com progresso e opção de reiniciar para atualizar.
- Busca de atualizações em Preferências, preservando comps e conta.
- Configurações do overlay movidas para Preferências; navegação da comp simplificada.
- Planejador do overlay com cards compactos e seleção direta de estrelas/pedidos.
- Aba Itens ocupa a largura disponível, sem coluna vazia à esquerda.
