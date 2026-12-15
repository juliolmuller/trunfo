import ArrowBack from '@mui/icons-material/ArrowBack';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Navigate, Link as RouterLink, useNavigate } from 'react-router';

import { useAuth } from '~/data/hooks';
import { createMatch } from '~/data/matches';
import { defaultSettings, MAX_NAME_LENGTH } from '~/domain/settings';

import { PageLoader } from '../../components/PageLoader';
import { draftFromSettings, settingsFromDraft } from '../../components/settingsDraft';
import { SettingsFields } from '../../components/SettingsFields';
import { useAction } from '../../components/useAction';
import { t } from '../../i18n/t';

export function NewMatchPage(): ReactNode {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pending, run } = useAction();
  const [name, setName] = useState('');
  const [ownerPlays, setOwnerPlays] = useState(true);
  const [draft, setDraft] = useState(() => draftFromSettings(defaultSettings()));
  const [submitted, setSubmitted] = useState(false);

  if (user === undefined) {
    return <PageLoader />;
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  const settings = settingsFromDraft(draft);
  const nameError = submitted && !name.trim();

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setSubmitted(true);

    if (!name.trim() || !settings) {
      return;
    }

    let matchId = '';
    const ok = await run(
      async () => {
        matchId = await createMatch(user, { name, settings, ownerPlays });
      },
      { error: t('newMatch.error') },
    );

    if (ok) {
      navigate(`/matches/${matchId}`);
    }
  };

  return (
    <Box sx={{ maxWidth: 720, mx: 'auto' }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2 }}>
        <IconButton component={RouterLink} to="/" aria-label={t('app.backHome')} edge="start">
          <ArrowBack />
        </IconButton>
        <Typography variant="h2" component="h1">
          {t('newMatch.title')}
        </Typography>
      </Stack>
      <Card component="form" onSubmit={(event: FormEvent) => submit(event)} noValidate>
        <CardContent sx={{ p: { xs: 2.5, sm: 4 } }}>
          <Stack spacing={3}>
            <TextField
              label={t('newMatch.name')}
              placeholder={t('newMatch.namePlaceholder')}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              error={nameError}
              helperText={nameError ? t('newMatch.nameRequired') : ' '}
              slotProps={{ htmlInput: { maxLength: MAX_NAME_LENGTH } }}
              autoFocus
            />
            <Box>
              <FormControlLabel
                control={
                  <Switch
                    checked={ownerPlays}
                    onChange={(event) => setOwnerPlays(event.target.checked)}
                  />
                }
                label={t('newMatch.ownerPlays')}
              />
              <FormHelperText sx={{ mt: 0 }}>{t('newMatch.ownerPlaysHint')}</FormHelperText>
            </Box>
            <Divider />
            <Typography variant="h4" component="h2">
              {t('newMatch.rules')}
            </Typography>
            <SettingsFields
              value={draft}
              onChange={setDraft}
              sequenceError={submitted && !settings}
            />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button type="submit" variant="contained" size="large" loading={pending}>
                {t('newMatch.submit')}
              </Button>
            </Box>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}

export default NewMatchPage;
