import EmojiEventsOutlined from '@mui/icons-material/EmojiEventsOutlined';
import History from '@mui/icons-material/History';
import StyleOutlined from '@mui/icons-material/StyleOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import { keyframes, useTheme } from '@mui/material/styles';
import Tab from '@mui/material/Tab';
import useMediaQuery from '@mui/material/useMediaQuery';
import { type ReactNode, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router';

import { useAuth, useConnected, useMatch, useSingleInstance } from '~/data/hooks';
import { isOfferedTo } from '~/domain/ownership';
import {
  canManage,
  canSeeTable,
  hasResults,
  isClosed,
  isInProgress,
  isOwner,
} from '~/domain/permissions';
import { playerOfUser } from '~/domain/players';
import { scoreboard, scoreboardPlayers } from '~/domain/scoreboard';

import { OfferActions } from '../../components/OfferActions';
import { PageLoader } from '../../components/PageLoader';
import { SidePanelLayout } from '../../components/SidePanelLayout';
import { t } from '../../i18n/t';
import { KeyboardProvider } from '../../keyboard/KeyboardProvider';
import { BottomTabs } from '../../layout/BottomTabs';
import { PageContainer } from '../../layout/PageContainer';
import { useEntryScroll, useEntryScrollRef, useEntryState } from '../../layout/useEntryState';
import { EMPHASIZED_DECELERATE, TAB_MOTION_MS } from '../../theme/motion';
import { NotFoundPage } from '../not-found/NotFoundPage';
import { BatteryWarning } from './BatteryWarning';
import { HistoryPanel } from './HistoryPanel';
import { MatchHeader } from './MatchHeader';
import { OtherInstanceDialog } from './OtherInstanceDialog';
import { ClosedPanel } from './phases/ClosedPanel';
import { PhasePanel } from './phases/PhasePanel';
import { PlayerLinks } from './PlayerLink';
import { RankingMotionProvider } from './RankingMotion';
import { ScoreboardPanel } from './ScoreboardPanel';
import { TableOrderProvider } from './TableOrder';
import { type MatchView } from './types';

type TabKey = 'history' | 'scoreboard' | 'table';

/**
 * Material's fade through, which Android uses between the destinations of a
 * bottom bar: they are side by side, so nothing slides.
 */
const fadeThrough = keyframes`
  from { opacity: 0; transform: scale(0.92); }
`;

/**
 * What is inside is laid out by the width it has, which the side panel changes,
 * and not by the screen's. Not around the bar at the bottom, which some
 * browsers would then fix to this box and not to the screen.
 */
const PAGE_WIDTH = { containerType: 'inline-size' } as const;

export function MatchPage(): ReactNode {
  const { matchId } = useParams();
  const { user } = useAuth();
  const { match, hands, stale, error } = useMatch(matchId);
  const instance = useSingleInstance(match, user?.id);
  // A blocked instance isn't following the match, so it doesn't count.
  const connected = useConnected(
    match,
    user === undefined || instance.blocked ? undefined : (user?.id ?? null),
  );
  const [tab, setTab] = useEntryState<TabKey>('match.tab', 'table');
  // The first section comes in with the page, so only a change of tab animates.
  const [tabChanged, setTabChanged] = useState(false);
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up('md'));

  // The bar is in reach however far down the page is, and each section starts at
  // its top.
  const openTab = useCallback(
    (next: TabKey): void => {
      setTab(next);
      setTabChanged(true);
      window.scrollTo(0, 0);
    },
    [setTab],
  );

  const currentHand = hands?.find((hand) => hand.id === match?.currentHandId) ?? null;
  // With results to show, a closed match has no table anymore: the podium goes
  // with the scoreboard.
  const finished = !!match && isClosed(match) && hasResults(match);
  const hasTable = !!match && !finished && canSeeTable(match, currentHand, user?.id);

  // On phones, the end of a hand takes everyone from the table to the
  // scoreboard, to see how it went. Who doesn't see the table is there already,
  // and sees the table again with the next bids. Not from the history, where
  // someone may be choosing a hand to look at, nor when the next hand has already been
  // dealt.
  const openHandIdRef = useRef<null | string>(null);

  useLayoutEffect(() => {
    if (!hands) {
      return;
    }

    const openHand = hands.find((hand) => hand.closedAt === null);
    const handEnded = !openHand && hands.some((hand) => hand.id === openHandIdRef.current);

    openHandIdRef.current = openHand?.id ?? null;

    if (handEnded && !wide && hasTable && tab === 'table') {
      openTab('scoreboard');
    }
  }, [hands, hasTable, openTab, tab, wide]);

  // The end of the match shows the podium in the same way, from wherever down
  // the page the person was. Not on opening a match closed before.
  const wasFinishedRef = useRef<boolean | null>(null);

  useLayoutEffect(() => {
    if (!hands || !match) {
      return;
    }

    const justFinished = finished && wasFinishedRef.current === false;

    wasFinishedRef.current = finished;

    if (justFinished && !wide && tab !== 'history') {
      openTab('scoreboard');
    }
  }, [finished, hands, match, openTab, tab, wide]);

  const view = useMemo<MatchView | null>(() => {
    if (!match || !hands) {
      return null;
    }

    const userId = user?.id ?? null;
    const players = new Map(match.players.map((player) => [player.id, player]));

    return {
      match,
      hands,
      currentHand,
      user: user ?? null,
      me: playerOfUser(match, userId),
      isOwner: isOwner(match, userId),
      canManage: canManage(match, userId),
      rows: scoreboard(scoreboardPlayers(match.players, hands), hands, match.settings),
      playerById: (playerId: string) => players.get(playerId),
    };
  }, [currentHand, match, hands, user]);

  const ranking = useMemo(() => view?.rows.map((row) => row.player.id), [view]);

  const sectionsRef = useRef<HTMLDivElement>(null);

  // The sections also wait for the sign-in, like the page below.
  useEntryScroll(sectionsRef, view !== null && user !== undefined);

  const panelRef = useEntryScrollRef('match.panelScroll');

  // Answering an offer needs only the match, so the offer shows even while the
  // history is loading or has failed to load.
  const offerNotice = match && user && match.offer && isOfferedTo(match, user.id) && (
    <Alert
      // A new offer starts with fresh buttons, even one to the same user.
      key={`${match.offer.id}:${match.offer.madeAt?.getTime() ?? ''}`}
      severity="info"
      action={<OfferActions matchId={match.id} offer={match.offer} userId={user.id} />}
      sx={{ alignItems: 'center', flexWrap: 'wrap' }}
    >
      {t('offer.body')}
    </Alert>
  );

  // A player has something to show once a hand was closed.
  const linkedMatchId = hands?.some((hand) => hand.closedAt !== null) ? matchId : undefined;

  // The notice and the page each keep their own place in every state below, so
  // neither a pending answer nor what the player was typing resets when the
  // history arrives or an offer comes and goes.
  // The side panel comes and goes around the page without remounting it.
  const withOffer = (body: ReactNode, panel?: ReactNode): ReactNode => (
    <PlayerLinks matchId={linkedMatchId}>
      <RankingMotionProvider ranking={ranking}>
        <SidePanelLayout
          panel={panel}
          panelRef={panelRef}
          resizeLabel={t('scoreboard.resize')}
          storageKey="trunfo.scoreboard.width"
        >
          <PageContainer>
            <Stack spacing={2}>
              {offerNotice}
              {body}
            </Stack>
          </PageContainer>
        </SidePanelLayout>
      </RankingMotionProvider>
    </PlayerLinks>
  );

  // Instead of the page, so nothing in it can be used, not even by the keyboard.
  if (instance.blocked) {
    return <OtherInstanceDialog onUseHere={instance.takeOver} pending={instance.takingOver} />;
  }

  if (error && (!match || !hands)) {
    return withOffer(<Alert severity="error">{t('match.loadError')}</Alert>);
  }

  // The actions need the whole history (who was dealt in, how many hands were
  // played), so the page waits for the hands as well as the match.
  if (match === undefined || user === undefined || (match && !hands)) {
    return withOffer(<PageLoader />);
  }

  if (!view) {
    return (
      <PageContainer>
        <NotFoundPage title={t('match.notFound.title')} body={t('match.notFound.body')} />
      </PageContainer>
    );
  }

  const table = (
    <Box sx={PAGE_WIDTH}>
      <PhasePanel view={view} />
    </Box>
  );
  const history = <HistoryPanel view={view} />;
  const scoreboardSection = finished ? (
    <ClosedPanel view={view} />
  ) : (
    <ScoreboardPanel view={view} />
  );
  // A section with nothing in it is hidden, so the page stays simple: the
  // scoreboard shows from the start of the match, unless it was closed without
  // results, the history from the first closed hand, and the table while this
  // person can see it. With only one of them left, phones show no tabs.
  const hasScoreboard =
    isInProgress(view.match) || (view.hands.length > 0 && (finished || !isClosed(view.match)));
  const hasHistory = view.hands.some((hand) => hand.closedAt !== null);
  const sections: Record<TabKey, boolean> = {
    history: hasHistory,
    scoreboard: hasScoreboard,
    table: hasTable,
  };
  const hasTabs = Object.values(sections).filter(Boolean).length > 1;
  const fallbackTab = hasTable ? 'table' : 'scoreboard';
  const shownTab = sections[tab] ? tab : fallbackTab;
  // On wide screens the scoreboard is beside the page, unless there is nothing
  // else to put there or the match is over, when it goes below the podium.
  const scoreboardAside = hasScoreboard && !finished && (hasTable || hasHistory);

  return withOffer(
    <KeyboardProvider>
      <TableOrderProvider>
        <Stack spacing={2}>
          {view.isOwner && isInProgress(view.match) && <BatteryWarning view={view} />}
          <Box sx={PAGE_WIDTH}>
            <MatchHeader
              connected={connected}
              tableShown={hasTable && (wide || shownTab === 'table')}
              view={view}
              onShowTable={() => openTab('table')}
            />
          </Box>
          {error && <Alert severity="error">{t('match.syncError')}</Alert>}
          {stale && (
            <Alert severity="info" variant="outlined">
              {t('app.stale')}
            </Alert>
          )}
          {finished && <Alert severity="info">{t('match.readOnly')}</Alert>}

          {/* Phones: one section at a time, with the tabs in a bar at the bottom
            of the screen, once there is more than one. The section keeps its place
            either way, so nothing the owner was doing resets when the tabs show up.
            The tabs come first in the document, so the Tab key goes from the open
            tab into its section. */}
          {!wide && (
            <Box ref={sectionsRef}>
              {hasTabs && (
                <BottomTabs value={shownTab} onChange={openTab} label={t('match.tabs.label')}>
                  <Tab
                    value="scoreboard"
                    label={t('match.tabs.scoreboard')}
                    icon={<EmojiEventsOutlined />}
                    id="tab-scoreboard"
                    aria-controls="panel-scoreboard"
                  />
                  {hasTable && (
                    <Tab
                      value="table"
                      label={t('match.tabs.table')}
                      icon={<StyleOutlined />}
                      id="tab-table"
                      aria-controls="panel-table"
                    />
                  )}
                  {hasHistory && (
                    <Tab
                      value="history"
                      label={t('match.tabs.history')}
                      icon={<History />}
                      id="tab-history"
                      aria-controls="panel-history"
                    />
                  )}
                </BottomTabs>
              )}
              <Box
                key={shownTab}
                sx={
                  tabChanged
                    ? {
                        animation: `${fadeThrough} ${TAB_MOTION_MS}ms ${EMPHASIZED_DECELERATE}`,
                        transformOrigin: '50% 30vh',
                      }
                    : undefined
                }
                {...(hasTabs && {
                  'role': 'tabpanel',
                  'id': `panel-${shownTab}`,
                  'aria-labelledby': `tab-${shownTab}`,
                })}
              >
                {shownTab === 'table' && table}
                {shownTab === 'scoreboard' && scoreboardSection}
                {shownTab === 'history' && history}
              </Box>
            </Box>
          )}

          {/* Laptops and TVs: the table with the history below it, once a hand has
            been closed. The scoreboard is a side panel, outside this column, or takes
            the place of the table when there is none beside it or the match is over. */}
          {wide && (
            <Stack ref={sectionsRef} spacing={2}>
              {hasTable && table}
              {hasScoreboard
                && !scoreboardAside
                && (finished ? (
                  scoreboardSection
                ) : (
                  // Narrow enough for the eye to go from a name to its score.
                  <Box sx={{ width: '100%', maxWidth: 720, alignSelf: 'center' }}>
                    {scoreboardSection}
                  </Box>
                ))}
              {hasHistory && <Card sx={{ p: { md: 3 } }}>{history}</Card>}
            </Stack>
          )}
        </Stack>
      </TableOrderProvider>
    </KeyboardProvider>,
    wide && scoreboardAside ? <ScoreboardPanel view={view} embedded /> : undefined,
  );
}

export default MatchPage;
