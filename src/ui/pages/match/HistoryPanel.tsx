import ChevronRight from '@mui/icons-material/ChevronRight';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode, useMemo } from 'react';
import { Link as RouterLink } from 'react-router';

import { closedHands } from '~/domain/scoreboard';

import { EmptyState } from '../../components/EmptyState';
import { TrumpColorLabel } from '../../components/TrumpColorLabel';
import { t, tp } from '../../i18n/t';
import { type SubpageState } from './subpageState';
import { type MatchView } from './types';

/**
 * Every closed hand, newest first. Each opens its page.
 */
export function HistoryPanel({ view }: { view: MatchView }): ReactNode {
  const hands = useMemo(() => closedHands(view.hands).reverse(), [view.hands]);

  return (
    <Stack spacing={2}>
      <Typography variant="h3" component="h2">
        {t('history.title')}
      </Typography>
      {hands.length === 0 ? (
        <EmptyState title={t('history.empty')} />
      ) : (
        <List disablePadding aria-label={t('history.title')}>
          {hands.map((hand, index) => (
            <ListItem key={hand.id} disablePadding divider={index < hands.length - 1}>
              <ListItemButton
                component={RouterLink}
                to={`/matches/${view.match.id}/hands/${hand.id}`}
                state={{ from: 'match' } satisfies SubpageState}
                sx={{ minHeight: 48, columnGap: 1.5, flexWrap: 'wrap', pr: 5 }}
              >
                <Typography sx={{ fontWeight: 600 }}>
                  {t('match.handLabel', { number: hand.index + 1 })}{' '}
                  <Typography component="span" sx={{ color: 'text.secondary' }}>
                    · {tp('match.cardsPerHand', hand.cardsPerHand)}
                  </Typography>
                </Typography>
                {hand.trumpColor && <TrumpColorLabel color={hand.trumpColor} />}
                <ChevronRight
                  sx={{
                    position: 'absolute',
                    right: 8,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'text.secondary',
                  }}
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      )}
    </Stack>
  );
}
