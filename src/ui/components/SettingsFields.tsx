import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { ZERO_BID_POINTS_MAX, ZERO_BID_POINTS_MIN, ZERO_BID_POINTS_STEP } from '~/domain/settings';
import { BidSumRule } from '~/domain/types';

import { formatScore } from '../i18n/format';
import { t } from '../i18n/t';

/**
 * The editable form of `MatchSettings`: the starting score stays as typed until
 * it is saved.
 */
export interface SettingsDraft {
  bidSumRule: BidSumRule;
  lateJoinStartingScore: string;
  zeroBidPoints: number;
  zeroBidScores: boolean;
}

export interface SettingsFieldsProps {
  onChange: (value: SettingsDraft) => void;
  value: SettingsDraft;
}

const zeroBidMarks = [ZERO_BID_POINTS_MIN, 0, ZERO_BID_POINTS_MAX].map((points) => ({
  value: points,
  label: formatScore(points),
}));

const rules: BidSumRule[] = [BidSumRule.FREE, BidSumRule.MUST_EQUAL, BidSumRule.MUST_NOT_EQUAL];

/**
 * The match settings agreed at the table (docs/rules.md#match-settings).
 */
export function SettingsFields({ value, onChange }: SettingsFieldsProps): ReactNode {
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
        {value.zeroBidScores ? (
          <Stack sx={{ px: 1, maxWidth: 360 }}>
            <Typography id="zero-bid-points" variant="body2" sx={{ color: 'text.secondary' }}>
              {t('settings.zeroBidPoints', { points: formatScore(value.zeroBidPoints) })}
            </Typography>
            <Slider
              aria-labelledby="zero-bid-points"
              value={value.zeroBidPoints}
              min={ZERO_BID_POINTS_MIN}
              max={ZERO_BID_POINTS_MAX}
              step={ZERO_BID_POINTS_STEP}
              marks={zeroBidMarks}
              valueLabelDisplay="auto"
              valueLabelFormat={formatScore}
              getAriaValueText={formatScore}
              onChange={(_, points) => set({ zeroBidPoints: points })}
            />
          </Stack>
        ) : (
          <FormHelperText sx={{ mt: 0 }}>{t('settings.zeroBidScores.hint')}</FormHelperText>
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
