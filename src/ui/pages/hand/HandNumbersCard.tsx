import { type ReactNode } from 'react';

import { type HandResult, type HandStats } from '~/domain/handStats';

import { type Figure, FigureList } from '../../components/stats/FigureList';
import { StatsCard } from '../../components/stats/StatsCard';
import { formatAverageScore, formatList, formatScore } from '../../i18n/format';
import { t, tp } from '../../i18n/t';

const MAX_NAMES = 2;

/**
 * A score and who made it: their names, or how many they are.
 */
function scoreFigure(label: string, score: number, results: readonly HandResult[]): Figure {
  const names = results.filter((result) => result.score === score).map(({ player }) => player.name);

  return {
    hint: names.length > MAX_NAMES ? tp('hand.players', names.length) : formatList(names),
    label,
    value: formatScore(score),
  };
}

function formatDuration(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;

  return hours > 0
    ? t('hand.numbers.hours', { hours, minutes })
    : t('hand.numbers.minutes', { minutes });
}

export function HandNumbersCard({ stats }: { stats: HandStats }): ReactNode {
  const scores = stats.results.map(({ score }) => score);
  const figures: Figure[] = [
    scoreFigure(t('hand.numbers.best'), Math.max(...scores), stats.results),
    scoreFigure(t('hand.numbers.worst'), Math.min(...scores), stats.results),
    { label: t('player.numbers.pointsWon'), value: formatScore(stats.pointsWon) },
    { label: t('player.numbers.pointsLost'), value: formatScore(stats.pointsLost) },
    {
      label: t('hand.numbers.average'),
      value: stats.averageScore === null ? '–' : formatAverageScore(stats.averageScore),
    },
    { label: t('player.numbers.over'), value: tp('hand.players', stats.missedOver) },
    { label: t('player.numbers.under'), value: tp('hand.players', stats.missedUnder) },
    {
      hint: t('hand.numbers.duration.hint'),
      label: t('hand.numbers.duration'),
      value: stats.durationMinutes === null ? '–' : formatDuration(stats.durationMinutes),
    },
  ];

  return (
    <StatsCard title={t('hand.numbers.title')}>
      <FigureList figures={figures} />
    </StatsCard>
  );
}
