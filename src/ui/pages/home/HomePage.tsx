import Add from '@mui/icons-material/Add';
import ArrowForward from '@mui/icons-material/ArrowForward';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardActions from '@mui/material/CardActions';
import Chip from '@mui/material/Chip';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import { useTheme } from '@mui/material/styles';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router';

import {
  type MyMatchesState,
  useAuth,
  useMatchesToFollow,
  useMyMatches,
  useOfferedMatches,
} from '~/data/hooks';
import { findMatchByCode } from '~/data/matches';
import { isMatchCode, MATCH_CODE_LENGTH, normalizeMatchCode } from '~/domain/matchCode';
import { activePlayers } from '~/domain/players';
import { type Match, MatchStatus } from '~/domain/types';

import { CardFan } from '../../cards/CardFan';
import { EmptyState } from '../../components/EmptyState';
import { OfferActions } from '../../components/OfferActions';
import { StatusChip } from '../../components/StatusChip';
import { useAction } from '../../components/useAction';
import { useDevicePreference } from '../../components/useDevicePreference';
import { formatDate } from '../../i18n/format';
import { t, tp } from '../../i18n/t';
import { KeyboardProvider } from '../../keyboard/KeyboardProvider';
import { useKeyHint } from '../../keyboard/KeyCap';
import { useLetterKeys } from '../../keyboard/useLetterKeys';
import { useSignIn } from '../../layout/AccountMenu';
import { useEntryState } from '../../layout/useEntryState';
import { loaderAppear } from '../../theme/motion';
import { keepMatchPass } from '../match/matchPass';
import { useScrolledTo } from './useScrolledTo';

const heroCards = [
  { value: 7, suit: 'blue' as const },
  { value: 11, suit: 'red' as const },
  { value: 3, suit: 'green' as const },
  { value: 20, suit: 'yellow' as const },
];

interface HeroProps {
  children: ReactNode;
  /**
   * Leaves the card art out when the hero stacks on narrow screens.
   */
  hideArtWhenStacked?: boolean;
}

function Hero({ children, hideArtWhenStacked = false }: HeroProps): ReactNode {
  const theme = useTheme();
  // Beside the text, the art starts out too narrow for the large cards.
  const largeCards = useMediaQuery(theme.breakpoints.up(1000));

  return (
    <Grid container spacing={{ xs: 3, md: 6 }} sx={{ alignItems: 'center', py: { xs: 1, md: 4 } }}>
      <Grid size={{ xs: 12, md: 6 }} sx={{ order: { xs: 2, md: 1 } }}>
        <Stack spacing={2.5}>{children}</Stack>
      </Grid>
      <Grid
        size={{ xs: 12, md: 6 }}
        sx={{
          order: { xs: 1, md: 2 },
          display: hideArtWhenStacked ? { xs: 'none', md: 'block' } : undefined,
        }}
      >
        <Box
          sx={{
            position: 'relative',
            borderRadius: '28px',
            py: { xs: 3, md: 6 },
            bgcolor: 'felt.main',
            backgroundImage:
              'radial-gradient(ellipse at 50% 30%, rgb(255 255 255 / 0.10), transparent 60%), radial-gradient(circle at 1px 1px, rgb(0 0 0 / 0.18) 1px, transparent 0)',
            backgroundSize: 'auto, 6px 6px',
            boxShadow: 'inset 0 0 60px rgb(0 0 0 / 0.35)',
            overflow: 'hidden',
          }}
        >
          <CardFan
            cards={heroCards}
            cardWidth={largeCards ? 120 : 92}
            spread={10}
            floating
            dealt
            sx={{ height: largeCards ? 260 : 170 }}
          />
        </Box>
      </Grid>
    </Grid>
  );
}

/**
 * Opens a match by its code, only while it is accepting players
 * (docs/decisions.md#d26-a-match-has-a-code-to-join-it).
 */
function OpenByCode(): ReactNode {
  const navigate = useNavigate();
  const { pending, run } = useAction();
  const [value, setValue] = useState('');
  const [problem, setProblem] = useState<null | string>(null);
  const openRef = useRef(true);

  useEffect(() => {
    openRef.current = true;

    return () => {
      openRef.current = false;
    };
  }, []);

  const submit = (event: FormEvent): void => {
    event.preventDefault();

    // Enter submits the form even while its button is loading.
    if (pending) {
      return;
    }

    if (!isMatchCode(value)) {
      setProblem(t('home.code.invalid', { length: MATCH_CODE_LENGTH }));

      return;
    }

    run(
      async () => {
        const result = await findMatchByCode(value);

        // Whoever left this page meanwhile stays where they went.
        if (!openRef.current) {
          return;
        }

        if (result.status === 'found') {
          // Whoever typed the code here joins without typing it again.
          keepMatchPass(result.matchId, value);
          navigate(`/matches/${result.matchId}`);
        } else {
          setProblem(t(`home.code.${result.status}`));
        }
      },
      { error: t('home.code.error') },
    );
  };

  return (
    <Box component="form" onSubmit={submit} noValidate>
      <TextField
        label={t('home.code.label')}
        placeholder={t('home.code.placeholder')}
        value={value}
        onChange={(event) => {
          setValue(normalizeMatchCode(event.target.value));
          setProblem(null);
        }}
        error={problem !== null}
        helperText={problem ?? ' '}
        size="small"
        slotProps={{
          formHelperText: { role: 'status' },
          htmlInput: { autoCapitalize: 'characters', autoCorrect: 'off', spellCheck: false },
          input: {
            autoComplete: 'off',
            readOnly: pending,
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  type="submit"
                  edge="end"
                  loading={pending}
                  aria-label={t('home.code.submit')}
                >
                  <ArrowForward />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
    </Box>
  );
}

function MatchCard({
  match,
  userId,
  offered = false,
}: {
  match: Match;
  offered?: boolean;
  userId: string;
}): ReactNode {
  const players = activePlayers(match.players);

  return (
    <Card
      variant={offered ? 'outlined' : undefined}
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        ...(offered && {
          borderColor: 'secondary.main',
          borderStyle: 'dashed',
        }),
      }}
    >
      <CardActionArea component={RouterLink} to={`/matches/${match.id}`} sx={{ p: 2, flexGrow: 1 }}>
        <Stack spacing={1.25}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <StatusChip status={match.status} />
            {offered && (
              <Chip label={t('home.offered')} color="secondary" variant="outlined" size="small" />
            )}
            {!offered && match.owner === userId && (
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {t('home.youOwn')}
              </Typography>
            )}
          </Stack>
          <Typography variant="h4" component="h3">
            {match.name}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {tp('home.players', players.length)} · {formatDate(match.createdAt)}
          </Typography>
        </Stack>
      </CardActionArea>
      {offered && match.offer && (
        <CardActions sx={{ px: 2, pb: 2, pt: 0 }}>
          <OfferActions matchId={match.id} offer={match.offer} userId={userId} />
        </CardActions>
      )}
    </Card>
  );
}

/**
 * How many matches a section shows at first, and how many more each time.
 */
const PAGE_SIZE = 6;

interface PagedMatchesProps {
  /**
   * Whether more matches may still come, after the ones in `matches`.
   */
  loading?: boolean;
  /**
   * Whether scrolling to the end loads more too, and not only the button. Just
   * for the last section of the page: in any other, it would keep pushing the
   * ones below out of reach.
   */
  loadOnScroll: boolean;
  matches: readonly Match[];
  /**
   * Names the section, which keeps its own count of matches shown.
   */
  name: string;
  /**
   * The ones among `matches` that are offered to the user.
   */
  offeredIds?: ReadonlySet<string>;
  userId: string;
}

/**
 * The matches of a section, a few at a time
 * (docs/decisions.md#d50-the-home-page-shows-matches-six-at-a-time). Opening
 * the home page from itself, or signing in as someone else, starts again from
 * the first ones.
 */
function PagedMatches(props: PagedMatchesProps): ReactNode {
  const { key } = useLocation();

  return <PagedGrid key={`${key}:${props.userId}`} {...props} />;
}

function PagedGrid({
  loading = false,
  loadOnScroll,
  matches,
  name,
  offeredIds,
  userId,
}: PagedMatchesProps): ReactNode {
  const [limit, setLimit] = useEntryState(`home.${userId}.${name}.limit`, PAGE_SIZE);
  const gridRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const focusRef = useRef<null | number>(null);
  const hasMore = matches.length > limit;
  const loadMore = useCallback(() => setLimit(limit + PAGE_SIZE), [limit, setLimit]);

  useScrolledTo(buttonRef, loadOnScroll && hasMore, loadMore);

  // The keyboard goes on from the first match the button loaded, since the
  // button moves away, or is gone.
  useEffect(() => {
    if (focusRef.current !== null) {
      gridRef.current?.children[focusRef.current]
        ?.querySelector('a')
        ?.focus({ preventScroll: true });
      focusRef.current = null;
    }
  }, [limit]);

  return (
    <>
      <Grid container spacing={2} ref={gridRef}>
        {matches.slice(0, limit).map((match) => (
          <Grid key={match.id} size={{ xs: 12, sm: 6, lg: 4 }}>
            <MatchCard match={match} userId={userId} offered={offeredIds?.has(match.id)} />
          </Grid>
        ))}
        {loading
          && !hasMore
          && [0, 1, 2].map((key) => (
            <Grid
              key={`loading-${key}`}
              size={{ xs: 12, sm: 6, lg: 4 }}
              sx={{ animation: loaderAppear() }}
            >
              <Skeleton variant="rounded" height={120} />
            </Grid>
          ))}
      </Grid>
      {hasMore && (
        <Button
          ref={buttonRef}
          onClick={() => {
            focusRef.current = limit;
            loadMore();
          }}
          sx={{ alignSelf: 'center', minHeight: 48 }}
        >
          {t('home.loadMore')}
        </Button>
      )}
    </>
  );
}

/**
 * The user's matches, with the ones offered to them first, marked as pending
 * (docs/decisions.md#d13-answers-to-open-questions). A match offered to a
 * member shows only once, as the offer. Closed matches stay out unless
 * `showClosed`, except the offered ones, which still await an answer.
 */
function MyMatches({
  loadOnScroll,
  showClosed,
  userId,
}: {
  loadOnScroll: boolean;
  showClosed: boolean;
  userId: string;
}): ReactNode {
  const own = useMyMatches(userId);
  const offers = useOfferedMatches(userId);
  // Each list shows as soon as it loads, and either one failing doesn't hide
  // the other: the failure shows as a notice above what did load. A list that
  // fails after loading keeps what it last had until its listener reconnects;
  // one that fails before counts as empty. A card left stale meanwhile is safe:
  // answering an offer that is gone says so.
  const offered = offers.matches ?? (offers.error ? [] : undefined);
  const offeredIds = new Set(offered?.map((match) => match.id));
  const matches =
    own.matches?.filter((match) => !offeredIds.has(match.id)) ?? (own.error ? [] : undefined);
  const visible = showClosed
    ? matches
    : matches?.filter((match) => match.status !== MatchStatus.CLOSED);
  const loading = !matches || !offered;

  const notices = (
    <>
      {own.error && <Alert severity="error">{t('home.loadError')}</Alert>}
      {offers.error && <Alert severity="warning">{t('home.offersError')}</Alert>}
    </>
  );

  // Both lists must load, or the offers fail, before the page can say there is
  // nothing, so a pending offer never goes unseen. Without the user's own
  // matches, the page can't say there are none.
  if (!loading && matches.length === 0 && offered.length === 0) {
    if (own.error) {
      return <Stack spacing={2}>{notices}</Stack>;
    }

    return (
      <Stack spacing={2}>
        {notices}
        <Card>
          <EmptyState
            title={t('home.empty.title')}
            body={t('home.empty.body')}
            action={
              <Button
                component={RouterLink}
                to="/matches/new"
                variant="contained"
                startIcon={<Add />}
              >
                {t('home.newMatch')}
              </Button>
            }
          />
        </Card>
      </Stack>
    );
  }

  if (!loading && visible?.length === 0 && offered.length === 0) {
    return (
      <Stack spacing={2}>
        {notices}
        <Card>
          <EmptyState title={t('home.noneOpen.title')} body={t('home.noneOpen.body')} />
        </Card>
      </Stack>
    );
  }

  return (
    <Stack spacing={2}>
      {notices}
      <PagedMatches
        name="own"
        matches={[...(offered ?? []), ...(visible ?? [])]}
        offeredIds={offeredIds}
        userId={userId}
        loading={loading}
        loadOnScroll={loadOnScroll}
      />
    </Stack>
  );
}

/**
 * The matches in progress of other people, for any signed-in user to follow
 * (docs/decisions.md#d38-signed-in-users-can-follow-any-match-in-progress).
 */
function MatchesToFollow({
  list: { error, matches = [] },
  userId,
}: {
  list: MyMatchesState;
  userId: string;
}): ReactNode {
  return (
    <Stack component="section" spacing={2} aria-labelledby="matches-to-follow">
      <Typography id="matches-to-follow" variant="h3" component="h2">
        {t('home.toFollow')}
      </Typography>
      {error && <Alert severity="warning">{t('home.toFollow.error')}</Alert>}
      <PagedMatches name="toFollow" matches={matches} userId={userId} loadOnScroll />
    </Stack>
  );
}

/**
 * Starts a match, also with the letter N.
 */
function NewMatchButton(): ReactNode {
  const ref = useRef<HTMLAnchorElement>(null);
  const navigate = useNavigate();
  const hint = useKeyHint('N');

  useLetterKeys(ref, { N: () => navigate('/matches/new') });

  return (
    <Button
      ref={ref}
      component={RouterLink}
      to="/matches/new"
      variant="contained"
      size="large"
      startIcon={<Add />}
      {...hint}
    >
      {t('home.newMatch')}
    </Button>
  );
}

export function HomePage(): ReactNode {
  const { user } = useAuth();
  const signIn = useSignIn();
  const toFollow = useMatchesToFollow(user?.id);
  // The section takes no room while there is nothing in it.
  const showToFollow = !!toFollow.matches?.length || toFollow.error !== null;
  const [showClosed, setShowClosed] = useDevicePreference('trunfo.home.showClosed', false);

  if (user === undefined) {
    return null;
  }

  if (!user) {
    return (
      <Hero>
        <Typography variant="overline" sx={{ color: 'secondary.main' }}>
          {t('app.tagline')}
        </Typography>
        <Typography variant="h1">{t('home.hero.title')}</Typography>
        <Typography sx={{ color: 'text.secondary', fontSize: '1.05rem' }}>
          {t('home.hero.body')}
        </Typography>
        <Box>
          <Button variant="contained" size="large" onClick={() => signIn()}>
            {t('auth.signIn')}
          </Button>
        </Box>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {t('home.watchHint')}
        </Typography>
        <OpenByCode />
      </Hero>
    );
  }

  return (
    <Stack spacing={4}>
      <Hero hideArtWhenStacked>
        <Typography variant="overline" sx={{ color: 'secondary.main' }}>
          {t('app.tagline')}
        </Typography>
        <Typography variant="h1">
          {t('home.greeting', { name: user.name.split(' ')[0] ?? user.name })}
        </Typography>
        <Box>
          <KeyboardProvider>
            <NewMatchButton />
          </KeyboardProvider>
        </Box>
        <OpenByCode />
      </Hero>
      <Stack component="section" spacing={2} aria-labelledby="my-matches">
        <Stack
          direction="row"
          sx={{ alignItems: 'center', columnGap: 3, flexWrap: 'wrap', minHeight: 48 }}
        >
          <Typography id="my-matches" variant="h3" component="h2">
            {t('home.myMatches')}
          </Typography>
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={showClosed}
                onChange={(event) => setShowClosed(event.target.checked)}
              />
            }
            label={t('home.showClosed')}
            slotProps={{ typography: { variant: 'body2' } }}
            sx={{ minHeight: 48, mr: 0 }}
          />
        </Stack>
        <MyMatches showClosed={showClosed} userId={user.id} loadOnScroll={!showToFollow} />
      </Stack>
      {showToFollow && <MatchesToFollow list={toFollow} userId={user.id} />}
    </Stack>
  );
}

export default HomePage;
