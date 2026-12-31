import EmojiEventsOutlined from '@mui/icons-material/EmojiEventsOutlined';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import { type CSSObject, type Theme } from '@mui/material/styles';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import { type ReactNode, useId, useMemo } from 'react';

import { closedHands, scoreboard, scoreboardPlayers, TIEBREAKERS } from '~/domain/scoreboard';

import { LiveAnnouncer, visuallyHidden } from '../../components/LiveAnnouncer';
import { ScoreValue } from '../../components/ScoreValue';
import { useIncludeInactive } from '../../components/useIncludeInactive';
import { formatScore } from '../../i18n/format';
import { t } from '../../i18n/t';
import { LinkedPlayerBadge } from './PlayerLink';
import { useRankingMotion } from './RankingMotion';
import { type MatchView } from './types';

/**
 * The hits leave the room to the names on phones, and in a side panel dragged
 * to be narrow.
 */
const bidsHitCell = (theme: Theme): CSSObject => ({
  display: 'none',
  [theme.breakpoints.up('sm')]: { display: 'table-cell' },
  [theme.containerQueries.down(320)]: { display: 'none' },
});

/**
 * How the scoreboard orders players with the same total, always in sight, so
 * whoever follows the match can tell why one is ahead of the other.
 */
function TiebreakersNote(): ReactNode {
  const titleId = useId();

  return (
    <Box
      component="section"
      aria-labelledby={titleId}
      sx={{
        mt: 1,
        pt: 1.5,
        borderTop: 1,
        borderColor: 'divider',
        color: 'text.secondary',
        typography: 'caption',
      }}
    >
      <Typography id={titleId} variant="caption" component="h3" sx={{ fontWeight: 700 }}>
        {t('scoreboard.tiebreakers.title')}
      </Typography>
      {t('scoreboard.tiebreakers.intro')}
      <Box component="ol" sx={{ my: 0.5, pl: 2.5 }}>
        {TIEBREAKERS.map((tiebreaker) => (
          <li key={tiebreaker}>{t(`scoreboard.tiebreakers.${tiebreaker}`)}</li>
        ))}
      </Box>
      {t('scoreboard.tiebreakers.shared')}
    </Box>
  );
}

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
   * Drawn without its own card, inside a side panel or below the podium.
   */
  embedded?: boolean;
  view: MatchView;
}): ReactNode {
  const [includeInactive, setIncludeInactive] = useIncludeInactive();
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
  const ranking = useMemo(() => rows.map((row) => row.player.id), [rows]);
  const bodyRef = useRankingMotion(ranking);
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
      <CardContent sx={{ p: { xs: 2, sm: 3 }, containerType: 'inline-size' }}>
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
          <Box component="caption" sx={visuallyHidden}>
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
              <Box component="th" scope="col" sx={bidsHitCell}>
                {t('scoreboard.bidsHit')}
              </Box>
              <Box component="th" scope="col" sx={{ pl: 1.5 }}>
                {t('scoreboard.lastHand')}
              </Box>
              <Box component="th" scope="col" sx={{ pl: 1.5 }}>
                {t('scoreboard.total')}
              </Box>
            </Box>
          </thead>
          <tbody ref={bodyRef}>
            {rows.map((row) => {
              const last = lastHand ? row.handScores[lastHand.id] : null;

              return (
                <Box
                  component="tr"
                  key={row.player.id}
                  sx={{
                    // The player's name opens their page from the whole row.
                    'position': 'relative',
                    'height': 48,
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
                    <LinkedPlayerBadge
                      player={row.player}
                      isMe={row.player.id === view.me?.id}
                      size="small"
                      cover
                    />
                  </Box>
                  <Box component="td" sx={[bidsHitCell, { color: 'text.secondary' }]}>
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
        <TiebreakersNote />
      </CardContent>
    </Card>
  );
}
