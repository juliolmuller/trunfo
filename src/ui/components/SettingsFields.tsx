import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { ZERO_BID_POINTS } from '~/domain/scoring';
import { BidSumRule } from '~/domain/types';

import { t } from '../i18n/t';

/**
 * The editable form of `MatchSettings`: the cards sequence stays as typed until
 * it is saved.
 */
export interface SettingsDraft {
  bidSumRule: BidSumRule;
  lateJoinStartingScore: string;
  sequenceMode: 'auto' | 'custom';
  sequenceText: string;
  zeroBidScores: boolean;
}

export interface SettingsFieldsProps {
  onChange: (value: SettingsDraft) => void;
  sequenceError?: boolean;
  value: SettingsDraft;
}

const rules: BidSumRule[] = [BidSumRule.FREE, BidSumRule.MUST_EQUAL, BidSumRule.MUST_NOT_EQUAL];

/**
 * The match settings agreed at the table (docs/rules.md#match-settings).
 */
export function SettingsFields({
  value,
  onChange,
  sequenceError = false,
}: SettingsFieldsProps): ReactNode {
  const set = (changes: Partial<SettingsDraft>): void => onChange({ ...value, ...changes });

  return (
    <Stack spacing={3}>
      <FormControl>
        <FormLabel id="bid-sum-rule" sx={{ fontWeight: 600, mb: 1 }}>
          {t('settings.bidSumRule')}
        </FormLabel>
        <RadioGroup
          aria-labelledby="bid-sum-rule"
          value={value.bidSumRule}
          onChange={(event) => set({ bidSumRule: event.target.value as BidSumRule })}
        >
          {rules.map((rule) => (
            <FormControlLabel
              key={rule}
              value={rule}
              control={<Radio />}
              sx={{ 'alignItems': 'flex-start', 'mb': 1, '& .MuiRadio-root': { mt: -0.75 } }}
              label={
                <span>
                  <Typography component="span" sx={{ fontWeight: 600, display: 'block' }}>
                    {t(`settings.bidSumRule.${rule}`)}
                  </Typography>
                  <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>
                    {t(`settings.bidSumRule.${rule}.hint`)}
                  </Typography>
                </span>
              }
            />
          ))}
        </RadioGroup>
      </FormControl>

      <FormControl>
        <FormControlLabel
          control={
            <Switch
              checked={value.zeroBidScores}
              onChange={(event) => set({ zeroBidScores: event.target.checked })}
            />
          }
          label={t('settings.zeroBidScores')}
        />
        <FormHelperText sx={{ mt: 0 }}>
          {t('settings.zeroBidScores.hint', { points: ZERO_BID_POINTS })}
        </FormHelperText>
      </FormControl>

      <FormControl>
        <FormLabel id="cards-sequence" sx={{ fontWeight: 600, mb: 1 }}>
          {t('settings.cardsSequence')}
        </FormLabel>
        <RadioGroup
          aria-labelledby="cards-sequence"
          value={value.sequenceMode}
          onChange={(event) =>
            set({ sequenceMode: event.target.value as SettingsDraft['sequenceMode'] })
          }
        >
          <FormControlLabel
            value="auto"
            control={<Radio />}
            label={t('settings.cardsSequence.auto')}
          />
          <FormControlLabel
            value="custom"
            control={<Radio />}
            label={t('settings.cardsSequence.custom')}
          />
        </RadioGroup>
        {value.sequenceMode === 'auto' && sequenceError && (
          <FormHelperText error>{t('settings.cardsSequence.autoTooFew')}</FormHelperText>
        )}
        {value.sequenceMode === 'custom' && (
          <TextField
            label={t('settings.cardsSequence.customLabel')}
            value={value.sequenceText}
            onChange={(event) => set({ sequenceText: event.target.value })}
            error={sequenceError}
            helperText={
              sequenceError
                ? t('settings.cardsSequence.invalid')
                : t('settings.cardsSequence.customHint')
            }
            sx={{ mt: 1 }}
            slotProps={{ htmlInput: { inputMode: 'text', autoComplete: 'off' } }}
          />
        )}
      </FormControl>

      <TextField
        type="number"
        label={t('settings.lateJoinStartingScore')}
        value={value.lateJoinStartingScore}
        onChange={(event) => set({ lateJoinStartingScore: event.target.value })}
        slotProps={{ htmlInput: { inputMode: 'numeric', step: 5 } }}
        sx={{ maxWidth: 360 }}
      />
    </Stack>
  );
}
