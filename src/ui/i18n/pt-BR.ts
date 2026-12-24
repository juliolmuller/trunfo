/**
 * Every text the player sees, in Brazilian Portuguese. Keys are in English and
 * describe meaning, not wording. Table terms follow docs/glossary.md.
 */
export const ptBR = {
  // App shell
  'app.name': 'Trunfo',
  'app.tagline': 'O placar do Trunfo em família',
  'app.home': 'Início',
  'app.skipToContent': 'Pular para o conteúdo',
  'app.offline': 'Você está sem internet. O placar mostrado pode estar desatualizado.',
  'app.offlineAction':
    'Sem internet, o jogo fica só para consulta. Tente de novo quando a conexão voltar.',
  'app.stale': 'Mostrando a última versão salva no aparelho. Atualizando…',
  'app.update.available': 'Tem uma versão nova do Trunfo.',
  'app.update.reload': 'Atualizar',
  'app.update.later': 'Depois',
  'app.offlineReady': 'O Trunfo já abre mesmo sem internet.',
  'app.loading': 'Carregando…',
  'app.error.title': 'Ops, essa tela deu problema',
  'app.error.body': 'Algo deu errado aqui. Tente recarregar; se continuar, volte ao início.',
  'app.error.reload': 'Recarregar',
  'app.notFound.title': 'Essa página não existe',
  'app.notFound.body': 'Confira o link ou volte ao início.',
  'app.backHome': 'Voltar ao início',

  // Theme
  'theme.label': 'Aparência',
  'theme.system': 'Automática',
  'theme.light': 'Clara',
  'theme.dark': 'Escura',

  // Auth
  'auth.signIn': 'Entrar com Google',
  'auth.signOut': 'Sair',
  'auth.signOutError': 'Não deu para sair agora. Tente de novo.',
  'auth.account': 'Sua conta',
  'auth.signInToPlay': 'Entre para criar jogos e dar seus palpites.',
  'auth.signInError': 'Não deu para entrar agora. Tente de novo.',
  'auth.popupClosed': 'A janela de login foi fechada antes de terminar.',

  // Profile
  'profile.edit': 'Editar perfil',
  'profile.title': 'Seu perfil',
  'profile.body': 'É assim que você aparece para todos nas partidas.',
  'profile.name': 'Nome',
  'profile.nameRequired': 'Escreva um nome.',
  'profile.saved': 'Perfil salvo.',
  'profile.saveError': 'Não deu para salvar o perfil. Tente de novo.',
  'profile.matchesError_one':
    'Perfil salvo, mas {count} partida em andamento ainda mostra o anterior. Salve de novo para tentar outra vez.',
  'profile.matchesError':
    'Perfil salvo, mas não deu para atualizar as partidas em andamento. Salve de novo para tentar outra vez.',
  'profile.matchesError_other':
    'Perfil salvo, mas {count} partidas em andamento ainda mostram o anterior. Salve de novo para tentar outra vez.',
  'profile.note':
    'A mudança aparece também nas partidas em andamento. Partidas encerradas ficam como foram jogadas.',

  // Keyboard
  'keyboard.typed': 'Digitado: {value}',
  'keyboard.numberHint': 'Digite o número ou use as setas. Backspace apaga.',
  'keyboard.oneMoreDigit': 'Digite mais um número.',
  'keyboard.empty': 'Digite um número primeiro.',
  'keyboard.notAllowed': 'Pela regra da soma, não dá para escolher {value}.',
  'keyboard.tooHigh': 'O máximo é {max}.',
  'keyboard.tooLow': 'O mínimo é {min}.',
  'keyboard.interrupted': '{name} já registrou. Agora é {next}.',
  'keyboard.interruptedLast': '{name} já registrou.',
  'keyboard.shortcuts': 'Atalhos',
  'keyboard.title': 'Atalhos do teclado',
  'keyboard.enable': 'Usar o teclado em qualquer lugar da tela',
  'keyboard.enableHint':
    'Vale só neste aparelho. Desligado, os números e as setas funcionam depois de entrar nas cartas com Tab.',
  'keyboard.does.bid': 'Escolher o palpite',
  'keyboard.does.tricks': 'Escolher as rodadas feitas',
  'keyboard.does.step': 'Aumentar ou diminuir o número',
  'keyboard.does.ends': 'Ir para o menor ou o maior número',
  'keyboard.does.erase': 'Apagar o que foi digitado',
  'keyboard.does.correct': 'Corrigir o último valor que você registrou',
  'keyboard.does.eraseOrCorrect':
    'Apagar o número ou, sem número, corrigir o último que você registrou',
  'keyboard.does.choosePlayer': 'Escolher de quem é o próximo resultado',
  'keyboard.does.addPlayer': 'Adicionar um jogador',
  'keyboard.does.share': 'Compartilhar o link',
  'keyboard.does.close': 'Fechar a janela ou sair do campo, sem salvar',
  'keyboard.does.help': 'Mostrar estes atalhos',

  // Avatar picker
  'avatar.photo': 'Foto',
  'avatar.photo.account': 'Foto da conta',
  'avatar.photo.none': 'Sem foto',
  'avatar.initials': 'Iniciais do nome',
  'avatar.generated': 'Avatar gerado',
  'avatar.style': 'Estilo do avatar',
  'avatar.style.thumbs': 'Carinhas',
  'avatar.style.lorelei': 'Retratos',
  'avatar.style.notionists': 'Rabiscos',
  'avatar.style.open-peeps': 'Pessoas',
  'avatar.style.pixel-art': 'Pixel',
  'avatar.style.shapes': 'Formas',
  'avatar.option': 'Avatar {number}',
  'avatar.shuffle': 'Gerar outros',

  // Home
  'home.hero.title': 'Chega de placar no papel.',
  'home.hero.body':
    'Palpites, rodadas feitas e pontos de cada partida, ao vivo no celular de todo mundo. O dono do jogo conduz a mesa; cada um dá o próprio palpite.',
  'home.watchHint': 'Quer só acompanhar? Abra o link do jogo que te mandaram, sem precisar entrar.',
  'home.greeting': 'Oi, {name}!',
  'home.newMatch': 'Novo jogo',
  'home.myMatches': 'Seus jogos',
  'home.showClosed': 'Exibir jogos encerrados',
  'home.noneOpen.title': 'Nenhum jogo aberto agora',
  'home.noneOpen.body': 'Para rever os antigos, ative “Exibir jogos encerrados”.',
  'home.empty.title': 'Nenhum jogo por aqui ainda',
  'home.empty.body': 'Crie um jogo e mande o link ou o código para a família entrar.',
  'home.code.label': 'Entrar com o código do jogo',
  'home.code.placeholder': 'Ex.: K7M2QX',
  'home.code.submit': 'Abrir o jogo',
  'home.code.invalid': 'O código tem {length} letras e números. Confira e tente de novo.',
  'home.code.notFound': 'Nenhum jogo tem esse código. Confira e tente de novo.',
  'home.code.notJoining': 'Esse jogo não está recebendo jogadores agora.',
  'home.code.error': 'Não deu para procurar o jogo. Tente de novo.',
  'home.loadError': 'Não deu para carregar seus jogos.',
  'home.youOwn': 'Você é o dono',
  'home.offered': 'Posse oferecida a você',
  'home.offersError':
    'Não deu para ver se alguém te ofereceu a posse de um jogo. Recarregue a página para tentar de novo.',

  // Ownership offers
  'offer.body':
    'O dono deste jogo ofereceu a posse para você. Se aceitar, você passa a conduzir a mesa.',
  'offer.accept': 'Aceitar',
  'offer.decline': 'Recusar',
  'offer.accepted': 'Agora você é o dono deste jogo.',
  'offer.declined': 'Oferta recusada.',
  'offer.gone': 'Esta oferta não vale mais: ela já foi respondida, cancelada ou trocada por outra.',
  'home.players_one': '{count} jogador',
  'home.players_other': '{count} jogadores',

  // Match status
  'status.players joining': 'Recebendo jogadores',
  'status.awaiting': 'Aguardando',
  'status.bidding': 'Coleta de palpites',
  'status.playing': 'Em jogo',
  'status.scoring': 'Coleta de resultados',
  'status.closed': 'Encerrado',

  // New match
  'newMatch.title': 'Novo jogo',
  'newMatch.name': 'Nome do jogo',
  'newMatch.namePlaceholder': 'Ex.: Natal na casa da vó',
  'newMatch.nameRequired': 'Dê um nome ao jogo.',
  'newMatch.ownerPlays': 'Eu também vou jogar',
  'newMatch.ownerPlaysHint': 'Você entra como jogador no primeiro lugar da mesa.',
  'newMatch.rules': 'Regras combinadas',
  'newMatch.submit': 'Criar jogo',
  'newMatch.error': 'Não deu para criar o jogo. Tente de novo.',

  // Settings
  'settings.bidSumRule': 'Regra da soma dos palpites',
  'settings.bidSumRule.free': 'Livre',
  'settings.bidSumRule.free.hint': 'Cada palpite vai de 0 ao número de cartas.',
  'settings.bidSumRule.mustEqual': 'Soma deve ser igual',
  'settings.bidSumRule.mustEqual.hint':
    'A soma dos palpites tem que dar o número de cartas. Os palpites que só podem ter um valor, como o do último, são preenchidos automaticamente.',
  'settings.bidSumRule.mustNotEqual': 'Soma não pode ser igual',
  'settings.bidSumRule.mustNotEqual.hint':
    'A soma dos palpites não pode dar o número de cartas. O último jogador tem um valor proibido.',
  'settings.zeroBidScores': 'Acertar zero pontua',
  'settings.zeroBidScores.hint': 'Desligado, quem palpita zero e acerta não ganha pontos.',
  'settings.zeroBidPoints': 'Pontos por acertar zero: {points}',
  'settings.lockedAfterStart':
    'O jogo já começou: as regras ficam como estão. Só o nome ainda pode mudar.',
  'settings.lockedError':
    'Uma partida começou enquanto você editava, e as regras ficaram fixas. Só o nome ainda pode mudar.',
  'settings.summary.sequence': 'Cartas: {sequence}',
  'settings.title': 'Configurações do jogo',
  'settings.save': 'Salvar',

  // Match page
  'match.notFound.title': 'Jogo não encontrado',
  'match.notFound.body': 'Esse link pode estar errado, ou o jogo não existe mais.',
  'match.loadError': 'Não deu para carregar o jogo. Confira sua conexão.',
  'match.syncError':
    'O jogo parou de atualizar. O que aparece aqui pode estar desatualizado; confira sua conexão e recarregue a página.',
  'match.tabs.label': 'Seções do jogo',
  'match.tabs.table': 'Mesa',
  'match.tabs.scoreboard': 'Placar',
  'match.tabs.history': 'Histórico',
  'match.share': 'Compartilhar',
  'match.share.title': 'Jogo de Trunfo: {name}',
  'match.share.text': 'Entre no jogo e acompanhe o placar ao vivo:',
  'match.share.copied': 'Link copiado!',
  'match.code': 'Código do jogo',
  'match.code.copy': 'Copiar o código',
  'match.code.copied': 'Código copiado!',
  'match.code.copyError':
    'O navegador não deixou copiar. Selecione o código na tela para copiá-lo.',
  'match.ownerBadge': 'Dono do jogo',
  'match.youAreOwner': 'Você é o dono deste jogo',
  'match.handLabel': 'Partida {number}',
  'match.cardsPerHand_one': '{count} carta',
  'match.cardsPerHand_other': '{count} cartas',
  'match.actionError': 'Não deu para salvar. Confira sua conexão e tente de novo.',
  'match.watching': 'Você está acompanhando este jogo.',
  'match.readOnly': 'Jogo encerrado. O placar fica disponível só para consulta.',

  // Owner menu
  'owner.menu': 'Ações do dono do jogo',
  'owner.changeStatus': 'Mudar status',
  'owner.changeStatus.title': 'Mudar o status do jogo',
  'owner.changeStatus.hint':
    'Use só para corrigir o andamento. O fluxo normal já muda o status sozinho.',
  'owner.editSettings': 'Configurações',
  'owner.transfer': 'Passar a posse',
  'owner.transfer.title': 'Passar a posse do jogo',
  'owner.transfer.body':
    'Escolha quem vai receber a posse. O jogo continua seu até a pessoa aceitar. Depois, você só continua com o jogo na sua lista se estiver jogando.',
  'owner.transfer.label': 'Novo dono',
  'owner.transfer.empty':
    'Só pode receber a posse quem tem conta no app e já jogou em algum dos seus jogos. Ainda não há ninguém assim.',
  'owner.transfer.submit': 'Oferecer a posse',
  'owner.transfer.pending': 'Oferta enviada para {name}. O jogo continua seu até a pessoa aceitar.',
  'owner.transfer.cancel': 'Cancelar oferta',
  'owner.transfer.loadError':
    'Não deu para carregar quem jogou nos seus outros jogos, então só aparecem os jogadores deste. Feche e abra de novo para tentar outra vez.',
  'owner.transfer.sent': 'Oferta enviada para {name}.',
  'owner.transfer.canceled': 'Oferta cancelada.',
  'owner.transfer.gone':
    'Esta oferta já foi respondida ou trocada por outra. Confira a oferta atual e tente de novo.',
  'owner.close': 'Encerrar o jogo',
  'owner.statusStale':
    'O jogo mudou enquanto isso. Feche esta janela, abra de novo para conferir e tente outra vez.',
  'owner.statusInvalid':
    'Não deu para mudar o status. Para começar, a mesa precisa de jogadores suficientes; para jogar, os palpites precisam estar completos e seguir a regra da soma.',
  'owner.close.title': 'Encerrar o jogo?',
  'owner.close.body':
    'Depois de encerrado, ninguém mais registra palpites, resultados ou correções. O placar fica público para consulta.',
  'owner.close.submit': 'Encerrar',
  'owner.cancelHand': 'Cancelar esta partida',
  'owner.cancelHand.title': 'Cancelar a partida?',
  'owner.cancelHand.body':
    'Os palpites e resultados desta partida serão descartados, e o jogo volta a aguardar a próxima partida.',
  'owner.cancelHand.submit': 'Cancelar partida',

  // Common
  'common.cancel': 'Cancelar',
  'common.confirm': 'Confirmar',
  'common.close': 'Fechar',
  'common.save': 'Salvar',
  'common.edit': 'Editar',
  'common.remove': 'Remover',
  'common.you': 'você',
  'common.more': 'Mais opções',

  // Players
  'players.title': 'Jogadores na mesa',
  'players.count': '{count} de {max}',
  'players.empty': 'Ninguém entrou ainda. Mande o link ou o código!',
  'players.join': 'Entrar no jogo',
  'players.joined': 'Você está no jogo!',
  'players.joinError': 'Não deu para entrar no jogo.',
  'players.signInToJoin': 'Entre com sua conta Google para participar.',
  'players.addGuest': 'Adicionar jogador sem conta',
  'players.addGuest.label': 'Nome do jogador',
  'players.addGuest.hint':
    'Para quem joga na mesa sem usar o app. Você registra os palpites e resultados dele.',
  'players.addGuest.submit': 'Adicionar',
  'players.addGuest.error': 'Não deu para adicionar {name}. Tente de novo.',
  'players.addGuest.lateHint':
    'Entra no meio do jogo com 0 pontos. Depois, ajuste a pontuação inicial no menu do jogador.',
  'players.full': 'A mesa está cheia: o máximo é {max} jogadores.',
  'players.kind.user': 'Joga pelo app',
  'players.kind.guest': 'Jogador sem conta',
  'players.left': 'Saiu do jogo',
  'players.drag': 'Mudar {name} de lugar na mesa',
  'players.drag.roleDescription': 'jogador que pode mudar de lugar',
  'players.drag.instructions':
    'Para mudar de lugar, aperte espaço ou enter, use as setas para cima e para baixo e aperte espaço ou enter de novo. Esc cancela.',
  'players.drag.picked': '{name} na mão, no lugar {seat}.',
  'players.drag.over': '{name} vai para o lugar {seat}.',
  'players.drag.dropped': '{name} agora está no lugar {seat}.',
  'players.drag.canceled': 'Mudança cancelada. {name} continua no lugar {seat}.',
  'players.moveUp': 'Mover para cima',
  'players.moveDown': 'Mover para baixo',
  'players.rename': 'Renomear',
  'players.rename.title': 'Renomear jogador',
  'players.avatar': 'Mudar avatar',
  'players.avatar.title': 'Avatar de {name}',
  'players.avatar.body': 'É assim que {name} aparece para todos neste jogo.',
  'players.lateJoiner': 'Entrou no meio com {score} pontos',
  'players.startingScore': 'Ajustar pontuação inicial',
  'players.startingScore.title': 'Pontuação inicial de {name}',
  'players.startingScore.body':
    'Quem entra no meio do jogo começa com a pontuação que a mesa combinar. Ela entra no total do placar.',
  'players.startingScore.label': 'Pontuação inicial',
  'players.startingScore.invalid': 'Digite um número inteiro.',
  'players.remove': 'Tirar da mesa',
  'players.remove.title': 'Tirar {name} da mesa?',
  'players.remove.bodyPlayed':
    'As partidas já jogadas continuam no placar. {name} não recebe cartas nas próximas.',
  'players.remove.betweenHands': 'Só dá para tirar alguém entre uma partida e outra.',
  'players.remove.bodyNew': '{name} sai da lista de jogadores.',
  'players.rejoin': 'Voltar para a mesa',
  'players.rejoin.whileJoining': 'Só volta quando o jogo reabrir para entrada de jogadores.',
  'players.manage': 'Gerenciar jogadores',
  'players.manage.stale': 'O jogo mudou enquanto isso. Confira como ele está e tente outra vez.',
  'players.tableOrderHint':
    'A ordem da mesa é o sentido horário: é nela que os palpites são dados. Para mudar alguém de lugar, arraste pela alça ou use as opções do jogador.',
  'players.tableMoving': 'A mesa está sendo reordenada. Tente de novo em instantes.',
  'players.start': 'Começar o jogo',
  'players.startHint_one': 'Falta {count} jogador para começar.',
  'players.startHint_other': 'Faltam {count} jogadores para começar.',
  'players.waitingOwner': 'Aguardando o dono do jogo começar.',

  // Awaiting
  'awaiting.title': 'Próxima partida',
  'awaiting.firstTitle': 'Primeira partida',
  'awaiting.summary': '{cards} · quem abre: {lead}',
  'awaiting.deal': 'Dar as cartas',
  'awaiting.waitingOwner': 'Aguardando o dono do jogo dar as cartas.',
  'deal.title': 'Partida {number}',
  'deal.cardsPerHand': 'Cartas por jogador',
  'deal.cardsPerHandHint': 'Com {players} jogadores, o máximo é {max}.',
  'deal.decrease': 'Menos uma carta',
  'deal.increase': 'Mais uma carta',
  'deal.leadPlayer': 'Quem abre os palpites',
  'deal.submit': 'Abrir palpites',
  'deal.notEnoughPlayers': 'São necessários pelo menos {min} jogadores na mesa.',

  // Bidding
  'bidding.title': 'Palpites',
  'bidding.turnOf': 'Vez de {name}',
  'bidding.yourTurn': 'Sua vez de palpitar!',
  'bidding.allPlaced': 'Todos palpitaram.',
  'bidding.pick': 'Quantas rodadas você vai fazer?',
  'bidding.pickFor': 'Palpite de {name}',
  'bidding.pickOther': 'Quantas rodadas {name} vai fazer?',
  'bidding.submit': 'Confirmar palpite',
  'bidding.forced': 'Pela regra, seu palpite tem que ser {bid}.',
  'bidding.forbidden': 'Pela regra, você não pode palpitar {bid}.',
  'bidding.forcedOther': 'Pela regra, o palpite de {name} tem que ser {bid}.',
  'bidding.forbiddenOther': 'Pela regra, {name} não pode palpitar {bid}.',
  'bidding.noneAllowed':
    'Os palpites anteriores já passam do número de cartas. O dono do jogo precisa corrigir algum.',
  'bidding.sum': 'Soma dos palpites: {sum} de {tricks}',
  'bidding.problem.missingBids': 'Faltam palpites.',
  'bidding.problem.sumMustEqual': 'A soma dos palpites tem que dar {tricks}.',
  'bidding.problem.sumMustNotEqual': 'A soma dos palpites não pode dar {tricks}.',
  'bidding.start': 'Começar as rodadas',
  'bidding.giveTurn': 'Dar a vez',
  'bidding.record': 'Registrar palpite',
  'bidding.waiting': 'Aguardando',
  'bidding.bidOf': 'Palpite de {name}: {bid}',
  'bidding.hidden': '{name} ainda não palpitou',
  'bidding.leadBadge': 'Abre',
  'bidding.turnBadge': 'Na vez',
  'bidding.announce': 'Vez de {name} palpitar.',

  // Playing
  'playing.title': 'Cartas na mesa',
  'playing.body':
    'Boa partida! Quando a última rodada acabar, o dono do jogo abre a coleta de resultados.',
  'playing.summary_one': '{count} rodada em jogo · palpites somam {sum}',
  'playing.summary_other': '{count} rodadas em jogo · palpites somam {sum}',
  'playing.collect': 'Coletar resultados',

  // Scoring
  'scoring.title': 'Resultados',
  'scoring.pick': 'Quantas rodadas você fez?',
  'scoring.pickFor': 'Rodadas feitas por {name}',
  'scoring.pickOther': 'Quantas rodadas {name} fez?',
  'scoring.submit': 'Confirmar resultado',
  'scoring.sum': 'Rodadas informadas: {sum} de {tricks}',
  'scoring.problem.missingResults': 'Faltam resultados.',
  'scoring.problem.sumMismatch':
    'As rodadas feitas somam {sum}, mas a partida teve {tricks}. Descubram na mesa quem se enganou e corrijam.',
  'scoring.close': 'Encerrar a partida',
  'scoring.closeError': 'Não deu para encerrar a partida. Confira os resultados e tente de novo.',
  'scoring.record': 'Registrar resultado',
  'scoring.clear': 'Liberar para informar de novo',
  'scoring.pending': 'Aguardando',
  'scoring.result': '{name}: palpitou {bid}, fez {tricks}',
  'scoring.hit': 'Acertou!',
  'scoring.missed': 'Errou por {diff}',

  // Scoreboard
  'scoreboard.title': 'Placar',
  'scoreboard.caption': 'Placar acumulado do jogo',
  'scoreboard.rank': 'Posição',
  'scoreboard.player': 'Jogador',
  'scoreboard.total': 'Total',
  'scoreboard.lastHand': 'Última',
  'scoreboard.bidsHit': 'Acertos',
  'scoreboard.includeInactive': 'Incluir inativos',
  'scoreboard.resize': 'Largura do placar',
  'scoreboard.empty': 'O placar aparece depois da primeira partida.',
  'scoreboard.points': '{score} pontos',
  'scoreboard.rankLabel': '{rank}º lugar',
  'scoreboard.scoreChanged': 'Placar atualizado. {name} lidera com {score} pontos.',

  // History
  'history.title': 'Histórico de partidas',
  'history.empty': 'Nenhuma partida encerrada ainda.',
  'history.bid': 'Palpite',
  'history.tricksWon': 'Fez',
  'history.score': 'Pontos',
  'history.notDealt': 'Não jogou',
  'history.edit': 'Corrigir',
  'history.editTitle': 'Corrigir partida {number}',
  'history.editHint': 'O placar é recalculado com os valores corrigidos.',
  'history.sumMismatch': 'As rodadas feitas somam {sum}, mas a partida teve {tricks}.',
  'history.missingValues': 'Preencha o palpite e as rodadas feitas de todos.',
  'history.saveError':
    'Não deu para salvar. Se alguém corrigiu esta mão ao mesmo tempo, feche e abra de novo para ver os valores atuais.',

  // Closed
  'closed.title': 'Fim de jogo!',
  'closed.winner': '{name} venceu com {score} pontos',
  'closed.tie': 'Empate na liderança com {score} pontos',
  'closed.podium': 'Pódio',
} as const;
