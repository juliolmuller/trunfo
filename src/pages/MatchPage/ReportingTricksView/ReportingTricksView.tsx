import { type ReactNode } from 'react';

import { type ChangeEvent, type DoneEvent, HandScoreBoard, Section } from '~/components';
import { useMatch } from '~/helpers';

export function ReportingTricksView(): ReactNode {
  const { activeMatch, activeHand, updateHand } = useMatch();
  const playerTurn = activeHand?.playerTurn;
  const cardsPerHand = activeHand?.cardsPerHand ?? 0;
  const logs = activeHand?.logs ?? [];
  const players = activeMatch?.players ?? [];

  function handleChange({ log, player }: ChangeEvent): void {
    // TODO: remove logging after proper implementation
    console.info('change', { log, player });
    updateHand({ logs });
  }

  function handleDone({ log, player, nextPlayer }: DoneEvent): void {
    // TODO: implement
    console.info('done', { log, player, nextPlayer });
  }

  return (
    <Section fullWidth maxWidth="md">
      <HandScoreBoard
        bidSum={0} // FIXME: update prop for this context
        logs={logs}
        players={players}
        playerTurn={playerTurn}
        cardsPerHand={cardsPerHand}
        status="scoring"
        title="Registrando Acertos e Erros"
        onCancel={() => {
          // TODO: implement
        }}
        onChange={handleChange}
        onDone={handleDone}
        onFinish={() => {
          // TODO: implement
        }}
      />
    </Section>
  );
}
