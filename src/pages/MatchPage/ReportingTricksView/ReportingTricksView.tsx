import { type ReactNode } from 'react';

import { type ChangeEvent, type DoneEvent, HandScoreBoard, Section } from '~/components';
import { useMatch } from '~/helpers';

export function ReportingTricksView(): ReactNode {
  const { activeMatch, activeHand, updateLog } = useMatch();
  const cardsPerHand = activeHand?.cardsPerHand ?? 0;
  const logs = activeHand?.logs ?? [];
  const players = activeMatch?.players ?? [];
  const bidSum = logs.reduce((total, log) => total + log.bid, 0);

  function handleChange({ log }: ChangeEvent): void {
    // Write only the changed record: the hand's logs list only current players, so writing it
    // back as a whole would delete the stored records of players removed after the hand.
    updateLog(log.id, { tricksWon: log.tricksWon });
  }

  function handleDone({ log, player, nextPlayer }: DoneEvent): void {
    // TODO: implement
    console.info('done', { log, player, nextPlayer });
  }

  return (
    <Section fullWidth maxWidth="md">
      <HandScoreBoard
        bidSum={bidSum}
        logs={logs}
        players={players}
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
