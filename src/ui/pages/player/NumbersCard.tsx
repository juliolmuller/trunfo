import { type ReactNode } from 'react';

import { type PlayerHand, type PlayerStats } from '~/domain/playerStats';

import { type Figure, FigureList } from '../../components/stats/FigureList';
import { StatsCard } from '../../components/stats/StatsCard';
import { formatAverageScore, formatNumber, formatScore } from '../../i18n/format';
import { t, tp } from '../../i18n/t';

function handFigure(label: string, played: null | PlayerHand): Figure {
  return {
    label,
    value: played ? formatScore(played.score) : '–',
    hint: played ? t('match.handLabel', { number: played.hand.index + 1 }) : undefined,
  };
}

export function NumbersCard({ stats }: { stats: PlayerStats }): ReactNode {
  const figures: Figure[] = [
    { label: t('player.numbers.pointsWon'), value: formatScore(stats.pointsWon) },
    { label: t('player.numbers.pointsLost'), value: formatScore(stats.pointsLost) },
    handFigure(t('player.numbers.bestHand'), stats.bestHand),
    handFigure(t('player.numbers.worstHand'), stats.worstHand),
    {
      label: t('player.numbers.average'),
      value: stats.averageScore === null ? '–' : formatAverageScore(stats.averageScore),
    },
    {
      label: t('player.numbers.streak'),
      value: formatNumber(stats.longestStreak),
      hint: t('player.numbers.streak.current', { count: stats.currentStreak }),
    },
    { label: t('player.numbers.over'), value: tp('player.hands', stats.missedOver) },
    { label: t('player.numbers.under'), value: tp('player.hands', stats.missedUnder) },
  ];

  return (
    <StatsCard title={t('player.numbers.title')}>
      <FigureList figures={figures} />
    </StatsCard>
  );
}
