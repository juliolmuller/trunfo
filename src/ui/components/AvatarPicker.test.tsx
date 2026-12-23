import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useState } from 'react';
import { describe, expect, it } from 'vitest';

import { renderWithTheme } from '~/test/render';

import { AvatarPicker } from './AvatarPicker';

const ACCOUNT_PHOTO = 'https://lh3.googleusercontent.com/a/ana';
const GENERATED = 'https://api.dicebear.com/10.x/thumbs/svg?seed=ana42';

function Picker({ initial = null }: { initial?: null | string }): ReactNode {
  const [photoURL, setPhotoURL] = useState(initial);

  return (
    <AvatarPicker
      accountPhotoURL={ACCOUNT_PHOTO}
      disabled={false}
      person={{ id: 'ana', name: 'Ana' }}
      photoURL={photoURL}
      onChange={setPhotoURL}
    />
  );
}

const option = (name: string): HTMLElement => screen.getByRole('radio', { name });

describe('AvatarPicker', () => {
  describe('with the keyboard', () => {
    it('has one tab stop per group: the chosen option, or the first', () => {
      renderWithTheme(<Picker />);

      const stops = screen.getAllByRole('radio').filter((radio) => radio.tabIndex === 0);

      expect(stops).toEqual([option('Sem foto'), option('Avatar 1')]);
    });

    it('chooses and focuses the next option with an arrow key', async () => {
      renderWithTheme(<Picker />);
      option('Avatar 1').focus();
      await userEvent.keyboard('{ArrowRight}');

      expect(option('Avatar 2')).toBeChecked();
      expect(option('Avatar 2')).toHaveFocus();
      expect(option('Avatar 2')).toHaveAttribute('tabindex', '0');
      expect(option('Avatar 1')).toHaveAttribute('tabindex', '-1');
    });

    it('goes round at both ends', async () => {
      renderWithTheme(<Picker />);
      option('Avatar 1').focus();
      await userEvent.keyboard('{ArrowUp}');

      expect(option('Avatar 8')).toBeChecked();
      expect(option('Avatar 8')).toHaveFocus();

      await userEvent.keyboard('{ArrowDown}');

      expect(option('Avatar 1')).toBeChecked();
      expect(option('Avatar 1')).toHaveFocus();
    });

    it('moves between the account photo and none', async () => {
      renderWithTheme(<Picker />);
      option('Sem foto').focus();
      await userEvent.keyboard('{ArrowLeft}');

      expect(option('Foto da conta')).toBeChecked();
      expect(option('Foto da conta')).toHaveFocus();
    });
  });

  it('keeps the avatar chosen before a shuffle on offer after another is chosen', async () => {
    renderWithTheme(<Picker initial={GENERATED} />);
    await userEvent.click(screen.getByRole('button', { name: 'Gerar outros' }));
    await userEvent.click(option('Avatar 2'));

    expect(option('Avatar 2')).toBeChecked();
    expect(option('Avatar 1').querySelector('img')).toHaveAttribute('src', GENERATED);
  });
});
