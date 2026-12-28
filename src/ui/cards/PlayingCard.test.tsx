import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithTheme } from '~/test/render';

import { PlayingCard } from './PlayingCard';

describe('PlayingCard', () => {
  it('keeps its text from being selected', () => {
    renderWithTheme(<PlayingCard label="Carta 7" value={7} />);

    expect(screen.getByRole('img', { name: 'Carta 7' })).toHaveStyle({ userSelect: 'none' });
  });
});
