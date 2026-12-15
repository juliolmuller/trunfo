import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithTheme } from '~/test/render';

import { NumberPicker } from './NumberPicker';

describe('NumberPicker', () => {
  it('offers every value from zero to the maximum', () => {
    renderWithTheme(<NumberPicker label="Palpite" max={3} value={null} onChange={vi.fn()} />);

    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-label'))).toEqual([
      '0',
      '1',
      '2',
      '3',
    ]);
  });

  it('reports the value tapped', async () => {
    const onChange = vi.fn();

    renderWithTheme(<NumberPicker label="Palpite" max={3} value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: '2' }));

    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('marks the selected value as checked', () => {
    renderWithTheme(<NumberPicker label="Palpite" max={2} value={1} onChange={vi.fn()} />);

    expect(screen.getByRole('radio', { name: '1' })).toHaveAttribute('aria-checked', 'true');
  });

  describe('with disallowed values', () => {
    it('shows them disabled', () => {
      renderWithTheme(
        <NumberPicker
          label="Palpite"
          max={3}
          value={null}
          onChange={vi.fn()}
          allowed={[0, 2, 3]}
        />,
      );

      expect(screen.getByRole('radio', { name: '1' })).toBeDisabled();
    });

    it('skips them with the arrow keys', async () => {
      const onChange = vi.fn();

      renderWithTheme(
        <NumberPicker label="Palpite" max={3} value={0} onChange={onChange} allowed={[0, 2, 3]} />,
      );
      screen.getByRole('radio', { name: '0' }).focus();
      await userEvent.keyboard('{ArrowRight}');

      expect(onChange).toHaveBeenCalledWith(2);
    });
  });
});
