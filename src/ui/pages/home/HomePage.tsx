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
import { type FormEvent, type ReactNode, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router';

import { useAuth, useMyMatches, useOfferedMatches } from '~/data/hooks';
import { activePlayers } from '~/domain/players';
import { type Match, MatchStatus } from '~/domain/types';

import { CardFan } from '../../cards/CardFan';
import { EmptyState } from '../../components/EmptyState';
import { OfferActions } from '../../components/OfferActions';
import { StatusChip } from '../../components/StatusChip';
import { useDevicePreference } from '../../components/useDevicePreference';
import { formatDate } from '../../i18n/format';
import { t, tp } from '../../i18n/t';
import { useSignIn } from '../../layout/AccountMenu';
import { parseMatchLink } from './matchLink';

const heroCards = [
  { value: 7, suit: 'blue' as const },
  { value: 11, suit: 'red' as const },
  { value: 3, suit: 'green' as const },
  { value: 20, suit: 'orange' as const },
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
  const wideHero = useMediaQuery(theme.breakpoints.up('md'));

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
            cardWidth={wideHero ? 120 : 92}
            spread={10}
            floating
            dealt
            sx={{ height: { xs: 170, md: 260 } }}
          />
        </Box>
      </Grid>
    </Grid>
  );
}

function OpenByLink(): ReactNode {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = (event: FormEvent): void => {
    event.preventDefault();

    const id = parseMatchLink(value);

    if (id) {
      navigate(`/matches/${id}`);
    } else {
      setInvalid(true);
    }
  };

  return (
    <Box component="form" onSubmit={submit} noValidate>
      <TextField
        label={t('home.open.label')}
        placeholder={t('home.open.placeholder')}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setInvalid(false);
        }}
        error={invalid}
        helperText={invalid ? t('home.open.invalid') : ' '}
        size="small"
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton type="submit" edge="end" aria-label={t('home.open.submit')}>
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
        ...(offered && { borderColor: 'secondary.main', borderStyle: 'dashed' }),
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
 * The user's matches, with the ones offered to them first, marked as pending
 * (docs/decisions.md#d13-answers-to-open-questions). A match offered to a
 * member shows only once, as the offer. Closed matches stay out unless
 * `showClosed`, except the offered ones, which still await an answer.
 */
function MyMatches({ showClosed, userId }: { showClosed: boolean; userId: string }): ReactNode {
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
      <Grid container spacing={2}>
        {offered?.map((match) => (
          <Grid key={match.id} size={{ xs: 12, sm: 6, lg: 4 }}>
            <MatchCard match={match} userId={userId} offered />
          </Grid>
        ))}
        {visible?.map((match) => (
          <Grid key={match.id} size={{ xs: 12, sm: 6, lg: 4 }}>
            <MatchCard match={match} userId={userId} />
          </Grid>
        ))}
        {loading
          && [0, 1, 2].map((key) => (
            <Grid key={`loading-${key}`} size={{ xs: 12, sm: 6, lg: 4 }}>
              <Skeleton variant="rounded" height={120} />
            </Grid>
          ))}
      </Grid>
    </Stack>
  );
}

export function HomePage(): ReactNode {
  const { user } = useAuth();
  const signIn = useSignIn();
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
        <OpenByLink />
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
          <Button
            component={RouterLink}
            to="/matches/new"
            variant="contained"
            size="large"
            startIcon={<Add />}
          >
            {t('home.newMatch')}
          </Button>
        </Box>
        <OpenByLink />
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
        <MyMatches showClosed={showClosed} userId={user.id} />
      </Stack>
    </Stack>
  );
}

export default HomePage;
