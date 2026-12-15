import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Counter, type CounterProps } from './Counter';

function renderCounter(props: Partial<CounterProps> = {}) {
  const onChange = vi.fn();
  const onPressEnter = vi.fn();

  render(
    <Counter name="tricks" value={5} onChange={onChange} onPressEnter={onPressEnter} {...props} />,
  );

  // The +/- controls are the wrapping `Paper` elements with `role="button"`.
  // The first and last entries are those wrappers; the middle ones are MUI icon buttons.
  const buttons = screen.getAllByRole('button');

  return {
    onChange,
    onPressEnter,
    decrementButton: buttons[0],
    incrementButton: buttons[buttons.length - 1],
    input: screen.getByRole('textbox'),
  };
}

describe('Counter', () => {
  describe('when rendered', () => {
    it('shows the current value', () => {
      renderCounter({ value: 7 });

      expect(screen.getByText('7')).toBeInTheDocument();
    });

    it('names its buttons after what it counts', () => {
      renderCounter({ label: 'Ana' });

      expect(screen.getByRole('button', { name: 'Diminuir Ana' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Aumentar Ana' })).toBeInTheDocument();
    });

    it('names its buttons generically without a label', () => {
      renderCounter();

      expect(screen.getByRole('button', { name: 'Diminuir' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Aumentar' })).toBeInTheDocument();
    });

    it('names its buttons generically with an empty label', () => {
      renderCounter({ label: '' });

      expect(screen.getByRole('button', { name: 'Diminuir' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Aumentar' })).toBeInTheDocument();
    });

    it('clamps the displayed value to the maximum', () => {
      renderCounter({ value: 99, max: 10 });

      expect(screen.getByText('10')).toBeInTheDocument();
    });
  });

  describe('when the increment control is used', () => {
    it('reports the next value to the parent', async () => {
      const user = userEvent.setup();
      const { onChange, incrementButton } = renderCounter();

      await user.click(incrementButton);

      expect(onChange).toHaveBeenCalledWith(6, 5);
    });
  });

  describe('when the decrement control is used', () => {
    it('reports the previous value to the parent', async () => {
      const user = userEvent.setup();
      const { onChange, decrementButton } = renderCounter();

      await user.click(decrementButton);

      expect(onChange).toHaveBeenCalledWith(4, 5);
    });
  });

  describe('when the value is already at the maximum', () => {
    it('does not increment', async () => {
      const user = userEvent.setup();
      const { onChange, incrementButton } = renderCounter({ value: 5, max: 5 });

      await user.click(incrementButton);

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('when the value is already at the minimum', () => {
    it('does not decrement', async () => {
      const user = userEvent.setup();
      const { onChange, decrementButton } = renderCounter({ value: 0, min: 0 });

      await user.click(decrementButton);

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('when an increment key is pressed', () => {
    it.each(['ArrowUp', 'ArrowRight', '+', '='])('increments on %s', (key) => {
      const { onChange, input } = renderCounter();

      fireEvent.keyUp(input, { key });

      expect(onChange).toHaveBeenCalledWith(6, 5);
    });
  });

  describe('when a decrement key is pressed', () => {
    it.each(['ArrowDown', 'ArrowLeft', '-', '_'])('decrements on %s', (key) => {
      const { onChange, input } = renderCounter();

      fireEvent.keyUp(input, { key });

      expect(onChange).toHaveBeenCalledWith(4, 5);
    });
  });

  describe('when Enter is pressed', () => {
    it('reports the current value', () => {
      const { onPressEnter, input } = renderCounter();

      fireEvent.keyUp(input, { key: 'Enter' });

      expect(onPressEnter).toHaveBeenCalledWith(5);
    });

    it('reports the clamped value when the prop is out of range', () => {
      const { onPressEnter, input } = renderCounter({ value: 99, max: 10 });

      fireEvent.keyUp(input, { key: 'Enter' });

      expect(onPressEnter).toHaveBeenCalledWith(10);
    });
  });

  describe('when a value is typed into the hidden input', () => {
    it('reports the parsed number', () => {
      const { onChange, input } = renderCounter();

      fireEvent.change(input, { target: { value: '7' } });

      expect(onChange).toHaveBeenCalledWith(7, 5);
    });

    it('clamps the typed value to the maximum', () => {
      const { onChange, input } = renderCounter({ max: 10 });

      fireEvent.change(input, { target: { value: '99' } });

      expect(onChange).toHaveBeenCalledWith(10, 5);
    });

    it('treats non-numeric input as zero', () => {
      const { onChange, input } = renderCounter();

      fireEvent.change(input, { target: { value: 'abc' } });

      expect(onChange).toHaveBeenCalledWith(0, 5);
    });
  });
});
