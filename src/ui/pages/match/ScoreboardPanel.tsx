import EmojiEventsOutlined from '@mui/icons-material/EmojiEventsOutlined';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import { type ReactNode, useMemo } from 'react';

import { closedHands, scoreboard, scoreboardPlayers } from '~/domain/scoreboard';

import { LiveAnnouncer } from '../../components/LiveAnnouncer';
import { PlayerBadge } from '../../components/PlayerBadge';
import { ScoreValue } from '../../components/ScoreValue';
import { useDevicePreference } from '../../components/useDevicePreference';
import { formatScore } from '../../i18n/format';
import { t } from '../../i18n/t';
import { type MatchView } from './types';

/**
 * The running total of every player at the table, leader first, with the last
 * hand's change. Players who left show, dimmed, only with the _incluir
 * inativos_ switch on, a choice kept on this device (D13).
 */
export function ScoreboardPanel({
  view,
  embedded = false,
}: {
  /**
   * Drawn without its own card, inside a side panel.
   */
  embedded?: boolean;
  view: MatchView;
}): ReactNode {
  const [includeInactive, setIncludeInactive] = useDevicePreference(
    'trunfo.scoreboard.includeInactive',
    false,
  );
  const closed = useMemo(() => closedHands(view.hands), [view.hands]);
  const lastHand = closed.at(-1);
  const rows = useMemo(
    () =>
      scoreboard(
        scoreboardPlayers(view.match.players, view.hands, { includeInactive }),
        view.hands,
        view.match.settings,
      ),
    [includeInactive, view.hands, view.match.players, view.match.settings],
  );
  const hasInactive = view.rows.some((row) => !row.player.active);
  const leader = rows[0];

  return (
    <Card
      sx={
        embedded
          ? {
              bgcolor: 'transparent',
              backgroundImage: 'none',
              border: 0,
              borderRadius: 0,
              boxShadow: 'none',
            }
          : undefined
      }
    >
      <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
          <EmojiEventsOutlined sx={{ color: 'secondary.main' }} />
          <Typography variant="h3" component="h2" sx={{ flexGrow: 1 }}>
            {t('scoreboard.title')}
          </Typography>
          {hasInactive && (
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={includeInactive}
                  onChange={(event) => setIncludeInactive(event.target.checked)}
                />
              }
              label={t('scoreboard.includeInactive')}
              slotProps={{ typography: { variant: 'body2' } }}
              sx={{ mr: 0 }}
            />
          )}
        </Stack>
        {leader && lastHand && (
          <LiveAnnouncer
            message={t('scoreboard.scoreChanged', {
              name: leader.player.name,
              score: formatScore(leader.totalScore),
            })}
          />
        )}
        {closed.length === 0 && (
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
            {t('scoreboard.empty')}
          </Typography>
        )}
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
          <Box
            component="caption"
            sx={{
              position: 'absolute',
              width: 1,
              height: 1,
              overflow: 'hidden',
              clip: 'rect(0 0 0 0)',
            }}
          >
            {t('scoreboard.caption')}
          </Box>
          <thead>
            <Box
              component="tr"
              sx={{
                '& th': {
                  typography: 'caption',
                  color: 'text.secondary',
                  fontWeight: 600,
                  pb: 1,
                  textAlign: 'right',
                },
              }}
            >
              <Box
                component="th"
                scope="col"
                sx={{
                  width: 36,
                  textAlign: 'left !important',
                  pl: '0 !important',
                }}
              >
                #
              </Box>
              <Box component="th" scope="col" sx={{ textAlign: 'left !important' }}>
                {t('scoreboard.player')}
              </Box>
              <Box component="th" scope="col" sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                {t('scoreboard.bidsHit')}
              </Box>
              <Box component="th" scope="col">
                {t('scoreboard.lastHand')}
              </Box>
              <Box component="th" scope="col">
                {t('scoreboard.total')}
              </Box>
            </Box>
          </thead>
          <tbody>
            {rows.map((row) => {
              const last = lastHand ? row.handScores[lastHand.id] : null;

              return (
                <Box
                  component="tr"
                  key={row.player.id}
                  sx={{
                    'borderTop': 1,
                    'borderColor': 'divider',
                    'bgcolor':
                      row.player.id === view.me?.id
                        ? 'color-mix(in srgb, var(--mui-palette-primary-main) 6%, transparent)'
                        : undefined,
                    '& td': {
                      py: { xs: 1, lg: 1.5 },
                      textAlign: 'right',
                      fontVariantNumeric: 'tabular-nums',
                    },
                  }}
                >
                  <Box component="td" sx={{ textAlign: 'left !important', pr: 1.25 }}>
                    <Typography
                      variant="numeral"
                      sx={{
                        fontSize: '1.1rem',
                        color: row.rank === 1 ? 'secondary.main' : 'text.secondary',
                      }}
                    >
                      {row.rank}
                    </Typography>
                  </Box>
                  <Box
                    component="td"
                    sx={{ textAlign: 'left !important', maxWidth: 0, width: '100%' }}
                  >
                    <PlayerBadge
                      player={row.player}
                      isMe={row.player.id === view.me?.id}
                      size="small"
                    />
                  </Box>
                  <Box
                    component="td"
                    sx={{ display: { xs: 'none', sm: 'table-cell' }, color: 'text.secondary' }}
                  >
                    {row.bidsHit}/{row.handsPlayed}
                  </Box>
                  <Box component="td" sx={{ pl: 1.5, fontSize: '0.875rem' }}>
                    {last === null || last === undefined ? '–' : <ScoreValue value={last} />}
                  </Box>
                  <Box component="td" sx={{ pl: 1.5 }}>
                    <ScoreValue
                      value={row.totalScore}
                      colored={false}
                      fontSize="clamp(1.1rem, 1.4vw + 0.6rem, 1.9rem)"
                    />
                  </Box>
                </Box>
              );
            })}
          </tbody>
        </Box>
      </CardContent>
    </Card>
  );
}
