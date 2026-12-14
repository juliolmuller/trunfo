import {
  Box,
  Button,
  Divider,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { type FormEvent, type ReactNode, useState } from 'react';
import { useNavigate } from 'react-router';

import { Section } from '~/components';
import { useLocalStorage, useMatch } from '~/helpers';
import { BidSumRule, ScoringMode } from '~/models';

export function MatchFormPage(): ReactNode {
  const navigate = useNavigate();
  const { createMatch } = useMatch();
  const [name, setName] = useState('');
  const [scoringMode, setScoringMode] = useLocalStorage('scoringMode', ScoringMode.STANDARD);
  const [zeroBidScores, setZeroBidScores] = useLocalStorage('zeroBidScores', false);
  const [bidSumRule, setBidSumRule] = useLocalStorage('bidSumRule', BidSumRule.FREE);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleCancel(): void {
    navigate('/', { replace: true });
  }

  async function handleSubmit(event: FormEvent): Promise<void> {
    try {
      event.preventDefault();
      setIsSubmitting(true);
      await createMatch({
        name,
        scoringMode,
        zeroBidScores,
        bidSumRule,
      });
    } catch {
      setIsSubmitting(false);
    }
  }

  return (
    <Section fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit}>
        <Stack sx={{ gap: 3 }}>
          <Typography
            sx={{
              mb: 2,
              textAlign: 'center',
            }}
            variant="h5"
          >
            Novo Jogo
          </Typography>

          <TextField
            autoFocus
            label="Nome do jogo (opcional)"
            size="small"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />

          <FormControl>
            <FormLabel id="scoring-mode-label">Modo de Pontuação</FormLabel>
            <RadioGroup
              name="scoringMode"
              value={scoringMode}
              onChange={(event) => setScoringMode(event.target.value as ScoringMode)}
              aria-labelledby="scoring-mode-label"
            >
              <FormControlLabel
                control={<Radio />}
                label="Multiplicação pelo número de apostas"
                value={ScoringMode.STANDARD}
              />

              <FormControlLabel
                control={<Radio />}
                label="Simplificada (+10 para acertos e -10 para erros)"
                value={ScoringMode.SIMPLIFIED}
              />
            </RadioGroup>
          </FormControl>

          <FormControl>
            <FormControlLabel
              checked={zeroBidScores}
              control={<Switch />}
              label="Pontuar em acertos com zero apostas (+5 pontos)"
              onChange={(_, checked) => setZeroBidScores(checked)}
            />
          </FormControl>

          <FormControl>
            <FormControlLabel
              checked={bidSumRule === BidSumRule.MUST_NOT_EQUAL}
              control={<Switch />}
              disabled={bidSumRule === BidSumRule.MUST_EQUAL}
              label="Quantidade total de apostas sempre diferente do número de rodadas"
              onChange={(_, checked) =>
                setBidSumRule(checked ? BidSumRule.MUST_NOT_EQUAL : BidSumRule.FREE)
              }
            />
          </FormControl>

          <FormControl>
            <FormControlLabel
              checked={bidSumRule === BidSumRule.MUST_EQUAL}
              control={<Switch />}
              disabled={bidSumRule === BidSumRule.MUST_NOT_EQUAL}
              label="Quantidade total de apostas sempre igual ao número de rodadas"
              onChange={(_, checked) =>
                setBidSumRule(checked ? BidSumRule.MUST_EQUAL : BidSumRule.FREE)
              }
            />
          </FormControl>

          <Divider />

          <Box
            sx={(theme) => ({
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-evenly',
              gap: 2,
              [theme.breakpoints.up('sm')]: {
                flexDirection: 'row-reverse',
              },
            })}
          >
            <Button
              sx={(theme) => ({
                [theme.breakpoints.down('sm')]: {
                  width: '100%',
                },
              })}
              type="submit"
            >
              Próximo
            </Button>

            <Button
              sx={(theme) => ({
                [theme.breakpoints.down('sm')]: {
                  width: '100%',
                },
              })}
              disabled={isSubmitting}
              variant="text"
              onClick={handleCancel}
            >
              Cancelar
            </Button>
          </Box>
        </Stack>
      </form>
    </Section>
  );
}
