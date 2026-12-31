import ArrowBack from '@mui/icons-material/ArrowBack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { type MouseEvent, type ReactNode } from 'react';
import { Link as RouterLink, useLocation, useNavigate, useParams } from 'react-router';

import { useAuth, useConnected, useMatch, useSingleInstance } from '~/data/hooks';
import { type Hand, type Match, type User } from '~/domain/types';

import { PageLoader } from '../../components/PageLoader';
import { t } from '../../i18n/t';
import { NotFoundPage } from '../not-found/NotFoundPage';
import { OtherInstanceDialog } from './OtherInstanceDialog';
import { type SubpageState } from './subpageState';

function BackButton({ matchId }: { matchId: string }): ReactNode {
  const navigate = useNavigate();
  const { state } = useLocation() as { state: null | SubpageState };
  const fromHand = state?.from === 'hand' ? state : null;

  return (
    <Button
      component={RouterLink}
      to={fromHand ? `/matches/${matchId}/hands/${fromHand.handId}` : `/matches/${matchId}`}
      startIcon={<ArrowBack />}
      onClick={(event: MouseEvent) => {
        const newTab = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

        // Back through the history, the page opens where the person left it.
        if (state?.from && !newTab) {
          event.preventDefault();
          navigate(-1);
        }
      }}
      sx={{ alignSelf: 'flex-start', ml: -2 }}
    >
      {fromHand ? t('subpage.back.hand', { number: fromHand.number }) : t('subpage.back.match')}
    </Button>
  );
}

/**
 * A page about one part of a match, such as a player or a hand. Anyone who can
 * see the match can see it, live, and it leads back to where it was opened.
 */
export function MatchSubpage({
  children,
}: {
  /**
   * Draws the page once the match and its hands are there.
   */
  children: (data: { hands: Hand[]; match: Match; user: null | undefined | User }) => ReactNode;
}): ReactNode {
  const { matchId = '' } = useParams();
  const { user } = useAuth();
  const { match, hands, stale, error } = useMatch(matchId);

  // Whoever looks at a part of the match still has the match open.
  const instance = useSingleInstance(match, user?.id);

  useConnected(match, user === undefined || instance.blocked ? undefined : (user?.id ?? null));

  if (instance.blocked) {
    return <OtherInstanceDialog onUseHere={instance.takeOver} pending={instance.takingOver} />;
  }

  if (error && (!match || !hands)) {
    return <Alert severity="error">{t('match.loadError')}</Alert>;
  }

  if (match === undefined || (match && !hands)) {
    return <PageLoader />;
  }

  if (!match || !hands) {
    return <NotFoundPage title={t('match.notFound.title')} body={t('match.notFound.body')} />;
  }

  return (
    <Stack spacing={2}>
      <BackButton matchId={matchId} />
      {error && <Alert severity="error">{t('match.syncError')}</Alert>}
      {stale && (
        <Alert severity="info" variant="outlined">
          {t('app.stale')}
        </Alert>
      )}
      {children({ hands, match, user })}
    </Stack>
  );
}
