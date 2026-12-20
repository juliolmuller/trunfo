import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProfileNotInMatchesError, saveProfile } from '~/data/profile';
import { type User } from '~/domain/types';
import { theme } from '~/ui/theme/theme';

import { FeedbackProvider } from '../components/Feedback';
import { ProfileDialog } from './ProfileDialog';

vi.mock('~/data/profile', async () => {
  class ProfileNotInMatchesError extends Error {
    public constructor(public readonly failedMatches: null | number) {
      super('not in matches');
    }
  }

  return { saveProfile: vi.fn(), ProfileNotInMatchesError };
});

const GOOGLE_PHOTO = 'https://lh3.googleusercontent.com/a/ana';
const GENERATED = 'https://api.dicebear.com/10.x/lorelei/svg?seed=ana42';

function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: 'u1',
    name: 'Ana',
    photoURL: GOOGLE_PHOTO,
    accountPhotoURL: GOOGLE_PHOTO,
    ...overrides,
  };
}

function dialog(user: User, onClose: () => void) {
  return (
    <ThemeProvider theme={theme}>
      <FeedbackProvider>
        <ProfileDialog open user={user} onClose={onClose} />
      </FeedbackProvider>
    </ThemeProvider>
  );
}

function renderDialog(user = buildUser(), onClose = vi.fn()) {
  const { rerender } = render(dialog(user, onClose));

  return { onClose, rerender: (next: User) => rerender(dialog(next, onClose)) };
}

describe('ProfileDialog', () => {
  beforeEach(() => {
    vi.mocked(saveProfile).mockReset().mockResolvedValue();
  });

  it('starts from the current name and photo', () => {
    renderDialog();

    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue('Ana');
    expect(screen.getByRole('radio', { name: 'Foto da conta' })).toBeChecked();
  });

  it('saves a new name and a generated avatar, then closes', async () => {
    const { onClose } = renderDialog();
    const name = screen.getByRole('textbox', { name: 'Nome' });

    await userEvent.clear(name);
    await userEvent.type(name, 'Aninha');
    await userEvent.click(screen.getByRole('radio', { name: 'Avatar 1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(saveProfile).toHaveBeenCalledWith(
      'u1',
      {
        name: 'Aninha',
        photoURL: expect.stringMatching(/^https:\/\/api\.dicebear\.com\/10\.x\/thumbs\/svg\?seed=/),
      },
      { name: 'Ana', photoURL: GOOGLE_PHOTO },
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('saves no photo, leaving the untouched name to the stored profile', async () => {
    renderDialog();

    await userEvent.click(screen.getByRole('radio', { name: 'Sem foto' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(saveProfile).toHaveBeenCalledWith(
      'u1',
      { photoURL: null },
      { name: 'Ana', photoURL: GOOGLE_PHOTO },
    );
  });

  describe('while saving', () => {
    it('lets nothing be edited', async () => {
      vi.mocked(saveProfile).mockReturnValue(new Promise(() => undefined));

      renderDialog();

      await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

      expect(screen.getByRole('textbox', { name: 'Nome' })).toBeDisabled();
      expect(screen.getByRole('radio', { name: 'Sem foto' })).toBeDisabled();
      expect(screen.getByRole('radio', { name: 'Avatar 1' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Gerar outros' })).toBeDisabled();
    });
  });

  describe('when the saved profile changes while it is open', () => {
    it('follows it in the fields the user has not touched', async () => {
      const user = buildUser({ photoURL: null });
      const { rerender } = renderDialog(user);
      const name = screen.getByRole('textbox', { name: 'Nome' });

      await userEvent.clear(name);
      await userEvent.type(name, 'Aninha');
      rerender({ ...user, name: 'Ana B', photoURL: GENERATED });

      expect(name).toHaveValue('Aninha');
      expect(screen.getByRole('radio', { name: 'Avatar 1' })).toBeChecked();

      await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

      // Only the name is the user's choice: the photo is left to the stored profile.
      expect(saveProfile).toHaveBeenCalledWith(
        'u1',
        { name: 'Aninha' },
        { name: 'Ana B', photoURL: GENERATED },
      );
    });
  });

  describe('when some open matches were not updated', () => {
    it('says so and stays open to save again', async () => {
      vi.mocked(saveProfile).mockRejectedValue(new ProfileNotInMatchesError(2));
      vi.spyOn(console, 'error').mockImplementation(() => undefined);

      const { onClose } = renderDialog();

      await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

      expect(
        await screen.findByText(/Perfil salvo, mas 2 partidas em andamento ainda mostram/),
      ).toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('retries with the profile as stored, not the earlier choices', async () => {
      vi.mocked(saveProfile).mockRejectedValueOnce(new ProfileNotInMatchesError(1));
      vi.spyOn(console, 'error').mockImplementation(() => undefined);

      renderDialog();

      await userEvent.click(screen.getByRole('radio', { name: 'Sem foto' }));
      await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
      await screen.findByText(/Perfil salvo, mas/);
      await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

      expect(saveProfile).toHaveBeenLastCalledWith(
        'u1',
        {},
        { name: 'Ana', photoURL: GOOGLE_PHOTO },
      );
    });
  });

  describe('with a generated avatar', () => {
    it('offers it first, in its style, selected', () => {
      renderDialog(buildUser({ photoURL: GENERATED }));

      expect(screen.getByRole('button', { name: 'Retratos' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.getByRole('radio', { name: 'Avatar 1' })).toBeChecked();
    });
  });

  describe('without an account photo', () => {
    it('does not offer it', () => {
      renderDialog(buildUser({ photoURL: null, accountPhotoURL: null }));

      expect(screen.queryByRole('radio', { name: 'Foto da conta' })).not.toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Sem foto' })).toBeChecked();
    });
  });

  describe('with a blank name', () => {
    it('does not save', async () => {
      renderDialog();

      await userEvent.clear(screen.getByRole('textbox', { name: 'Nome' }));

      expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
      expect(screen.getByText('Escreva um nome.')).toBeInTheDocument();
    });
  });
});
