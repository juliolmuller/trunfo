import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithTheme } from '~/test/render';

import { useNumberKeys } from '../keyboard/useNumberKeys';
import { NumberPicker as Picker } from './NumberPicker';

function NumberPicker({
  allowed,
  label,
  max,
  onChange,
  onConfirm = () => undefined,
  value,
}: {
  allowed?: number[];
  label: string;
  max: number;
  onChange: (value: null | number) => void;
  onConfirm?: () => void;
  value: null | number;
}) {
  const keys = useNumberKeys({ onChange, onConfirm, range: { allowed, max, min: 0 }, value });

  return <Picker label={label} keys={keys} />;
}

function cardOf(radio: HTMLElement): HTMLElement {
  return radio.firstElementChild as HTMLElement;
}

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

  describe('presentation', () => {
    it('shows the selected value at full opacity and full size', () => {
      renderWithTheme(<NumberPicker label="Palpite" max={2} value={1} onChange={vi.fn()} />);

      const card = cardOf(screen.getByRole('radio', { name: '1' }));

      expect(card).toHaveStyle({ opacity: '1', transform: 'scale(1)' });
    });

    it('dims and shrinks the values that are not selected', () => {
      renderWithTheme(<NumberPicker label="Palpite" max={2} value={1} onChange={vi.fn()} />);

      for (const name of ['0', '2']) {
        expect(cardOf(screen.getByRole('radio', { name }))).toHaveStyle({
          opacity: '0.7',
          transform: 'scale(0.88)',
        });
      }
    });

    it('does not outline the selected value', () => {
      renderWithTheme(<NumberPicker label="Palpite" max={2} value={1} onChange={vi.fn()} />);

      const selected = screen.getByRole('radio', { name: '1' });
      const unselected = screen.getByRole('radio', { name: '0' });

      expect(getComputedStyle(selected).outlineStyle).toBe('none');
      expect(getComputedStyle(selected).outlineStyle).toBe(
        getComputedStyle(unselected).outlineStyle,
      );
    });

    it('dims disallowed values further', () => {
      renderWithTheme(
        <NumberPicker label="Palpite" max={3} value={1} onChange={vi.fn()} allowed={[0, 1, 3]} />,
      );

      expect(cardOf(screen.getByRole('radio', { name: '2' }))).toHaveStyle({
        opacity: '0.25',
        transform: 'scale(0.88)',
      });
    });

    it('dims a selected value that is no longer allowed', () => {
      renderWithTheme(
        <NumberPicker label="Palpite" max={2} value={1} onChange={vi.fn()} allowed={[0, 2]} />,
      );

      expect(cardOf(screen.getByRole('radio', { name: '1' }))).toHaveStyle({
        opacity: '0.25',
        transform: 'scale(1)',
      });
    });

    it('transitions opacity and transform smoothly', () => {
      renderWithTheme(<NumberPicker label="Palpite" max={2} value={1} onChange={vi.fn()} />);

      for (const name of ['0', '1']) {
        const transition = getComputedStyle(cardOf(screen.getByRole('radio', { name }))).transition;

        expect(transition).toContain('transform 0.16s');
        expect(transition).toContain('opacity 0.16s');
      }
    });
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

    it('moves the focus to the value picked with the arrow keys', async () => {
      function StatefulPicker() {
        const [value, setValue] = useState<null | number>(0);

        return (
          <NumberPicker
            label="Palpite"
            max={3}
            value={value}
            onChange={setValue}
            allowed={[0, 2, 3]}
          />
        );
      }

      renderWithTheme(<StatefulPicker />);
      screen.getByRole('radio', { name: '0' }).focus();
      await userEvent.keyboard('{ArrowRight}');

      expect(screen.getByRole('radio', { name: '2' })).toHaveAttribute('aria-checked', 'true');
      expect(screen.getByRole('radio', { name: '2' })).toHaveFocus();
      expect(screen.getByRole('radio', { name: '2' })).toHaveAttribute('tabindex', '0');
    });

    it('keeps a tab stop on the first allowed value when the selected one is no longer allowed', () => {
      renderWithTheme(
        <NumberPicker label="Palpite" max={2} value={1} onChange={vi.fn()} allowed={[0, 2]} />,
      );

      expect(screen.getByRole('radio', { name: '0' })).toHaveAttribute('tabindex', '0');
      expect(screen.getByRole('radio', { name: '2' })).toHaveAttribute('tabindex', '-1');
    });
  });

  describe('with the focus in it', () => {
    it('increases with the up arrow and decreases with the down arrow', async () => {
      const onChange = vi.fn();

      renderWithTheme(<NumberPicker label="Palpite" max={3} value={1} onChange={onChange} />);
      screen.getByRole('radio', { name: '1' }).focus();
      await userEvent.keyboard('{ArrowUp}');

      expect(onChange).toHaveBeenLastCalledWith(2);

      await userEvent.keyboard('{ArrowDown}');

      expect(onChange).toHaveBeenLastCalledWith(0);
    });

    it('confirms with Enter instead of selecting again', async () => {
      const onConfirm = vi.fn();

      renderWithTheme(
        <NumberPicker label="Palpite" max={3} value={1} onChange={vi.fn()} onConfirm={onConfirm} />,
      );
      await userEvent.click(screen.getByRole('radio', { name: '1' }));
      await userEvent.keyboard('{Enter}');

      expect(onConfirm).toHaveBeenCalledOnce();
    });
  });
});
