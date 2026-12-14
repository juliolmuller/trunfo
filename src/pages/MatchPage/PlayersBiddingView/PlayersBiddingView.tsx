import { type ReactNode, useMemo } from 'react';

import { type ChangeEvent, HandScoreBoard, Section } from '~/components';
import { useMatch } from '~/helpers';
import { BidSumRule } from '~/models';

export function PlayersBiddingView(): ReactNode {
  const { activeMatch, activeHand, abortHand, updateLog, startHand } = useMatch();
  const playerTurn = activeHand?.playerTurn;
  const cardsPerHand = activeHand?.cardsPerHand ?? 0;
  const logs = useMemo(() => activeHand?.logs ?? [], [activeHand?.logs]);
  const players = useMemo(() => activeMatch?.players ?? [], [activeMatch?.players]);
  const bidSum = logs.reduce((total, log) => total + log.bid, 0);
  const error = useMemo(() => {
    if (activeMatch?.bidSumRule === BidSumRule.MUST_EQUAL && bidSum !== cardsPerHand)
      return 'O número de apostas deve ser equivalente ao número de rodadas';
    if (activeMatch?.bidSumRule === BidSumRule.MUST_NOT_EQUAL && bidSum === cardsPerHand)
      return 'O número de apostas deve ser diferente do número de rodadas';
  }, [activeMatch?.bidSumRule, bidSum, cardsPerHand]);

  function handleStartHand(): void {
    startHand();
  }

  function handleCancel(): void {
    abortHand();
  }

  function handleChange({ log }: ChangeEvent): void {
    updateLog(log.id, log);
  }

  function handleDone(): void {}

  return (
    <Section fullWidth maxWidth="md">
      <HandScoreBoard
        error={error}
        bidSum={bidSum}
        logs={logs}
        players={players}
        playerTurn={playerTurn}
        cardsPerHand={cardsPerHand}
        status="betting"
        title="Registrando Apostas"
        onCancel={handleCancel}
        onChange={handleChange}
        onDone={handleDone}
        onFinish={handleStartHand}
      />
    </Section>
  );
}
