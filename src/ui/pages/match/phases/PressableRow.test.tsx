import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithTheme } from '~/test/render';

import { PressableRow } from './PressableRow';

describe('PressableRow', () => {
  it('counts holding Enter as one press', async () => {
    const onPress = vi.fn();

    renderWithTheme(
      <PressableRow label="Registrar" badge="Player 1" onPress={onPress}>
        3
      </PressableRow>,
    );
    act(() => screen.getByRole('button', { name: 'Registrar' }).focus());
    await userEvent.keyboard('{Enter>5/}');

    expect(onPress).toHaveBeenCalledOnce();
  });
});
