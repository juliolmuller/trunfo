import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithTheme } from '~/test/render';

import { NumberField } from './NumberField';

describe('NumberField', () => {
  const onChange = vi.fn();
  const field = (): HTMLElement => screen.getByRole('textbox', { name: 'Palpite' });

  beforeEach(() => {
    onChange.mockClear();
    renderWithTheme(<NumberField label="Palpite" max={12} value={3} onChange={onChange} />);
  });

  it('replaces the number when reached with Tab', async () => {
    await userEvent.tab();
    await userEvent.keyboard('10');

    expect(field()).toHaveValue('10');
    expect(onChange).toHaveBeenLastCalledWith(10);
  });

  it('explains a number that is too high and gives no value', async () => {
    await userEvent.tab();
    await userEvent.keyboard('13');

    expect(field()).toHaveAccessibleDescription('O máximo é 12.');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('checks every digit typed, even after leading zeros', async () => {
    await userEvent.tab();
    await userEvent.keyboard('00013');

    expect(field()).toHaveAccessibleDescription('O máximo é 12.');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('ignores what is not a digit', async () => {
    await userEvent.tab();
    await userEvent.keyboard('-5');

    expect(onChange).toHaveBeenLastCalledWith(5);
  });

  it('keeps a number that is too high when the arrows are pressed', async () => {
    await userEvent.tab();
    await userEvent.keyboard('13{ArrowDown}{ArrowUp}');

    expect(field()).toHaveValue('13');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('steps with the arrows, down to zero', async () => {
    await userEvent.tab();
    await userEvent.keyboard('{ArrowUp}');

    expect(onChange).toHaveBeenLastCalledWith(4);

    await userEvent.keyboard('{ArrowDown>6/}');

    expect(onChange).toHaveBeenLastCalledWith(0);
  });
});
