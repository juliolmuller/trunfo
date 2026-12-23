import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import Login from '@mui/icons-material/Login';
import Logout from '@mui/icons-material/Logout';
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import SettingsBrightnessOutlined from '@mui/icons-material/SettingsBrightnessOutlined';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListSubheader from '@mui/material/ListSubheader';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { type Theme, useColorScheme } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import useMediaQuery from '@mui/material/useMediaQuery';
import { type ReactNode, useState } from 'react';

import { signInWithGoogle, signOut } from '~/data/auth';
import { useAuth } from '~/data/hooks';

import { useFeedback } from '../components/Feedback';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { t } from '../i18n/t';
import { ProfileDialog } from './ProfileDialog';

type Mode = 'dark' | 'light' | 'system';

const modes: Array<{ icon: ReactNode; label: string; mode: Mode }> = [
  {
    mode: 'system',
    label: t('theme.system'),
    icon: <SettingsBrightnessOutlined fontSize="small" />,
  },
  { mode: 'light', label: t('theme.light'), icon: <LightModeOutlined fontSize="small" /> },
  { mode: 'dark', label: t('theme.dark'), icon: <DarkModeOutlined fontSize="small" /> },
];

export function useSignIn(): () => Promise<void> {
  const { notify } = useFeedback();

  return async () => {
    try {
      await signInWithGoogle();
    } catch (error) {
      const code = (error as { code?: string }).code ?? '';

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        notify(t('auth.popupClosed'));
      } else {
        console.error('[auth] sign in failed', error);
        notify(t('auth.signInError'), 'error');
      }
    }
  };
}

/**
 * The sign-in button of the top bar. On a phone its text would fill the bar and
 * crowd the brand, so it is an icon there. It is the same button at every
 * width, so it keeps the keyboard focus when the screen is resized or turned.
 */
function SignInButton(): ReactNode {
  const signIn = useSignIn();
  const compact = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));

  return (
    <Tooltip title={compact ? t('auth.signIn') : ''}>
      <Button
        variant={compact ? 'text' : 'contained'}
        color="primary"
        size="small"
        aria-label={t('auth.signIn')}
        onClick={() => signIn()}
        sx={compact ? { minWidth: 48, minHeight: 48, p: 0 } : { mr: 0.5 }}
      >
        {compact ? <Login /> : t('auth.signIn')}
      </Button>
    </Tooltip>
  );
}

/**
 * The account and appearance menu in the top bar.
 */
export function AccountMenu(): ReactNode {
  const { user } = useAuth();
  const { mode, setMode } = useColorScheme();
  const { notify } = useFeedback();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);

  const close = (): void => setAnchor(null);

  return (
    <>
      {user === null && <SignInButton />}
      <IconButton
        aria-label={user ? t('auth.account') : t('theme.label')}
        aria-haspopup="menu"
        aria-expanded={anchor ? 'true' : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        {user ? <PlayerAvatar person={user} size={32} /> : <SettingsBrightnessOutlined />}
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={close}
        slotProps={{ paper: { sx: { minWidth: 220 } } }}
      >
        {user && (
          <ListSubheader sx={{ lineHeight: 2.5, bgcolor: 'transparent' }}>
            {user.name}
          </ListSubheader>
        )}
        {user && (
          <MenuItem
            onClick={() => {
              close();
              setEditingProfile(true);
            }}
          >
            <ListItemIcon>
              <ManageAccountsOutlined fontSize="small" />
            </ListItemIcon>
            {t('profile.edit')}
          </MenuItem>
        )}
        {user && <Divider />}
        <ListSubheader sx={{ lineHeight: 2.5, bgcolor: 'transparent' }}>
          {t('theme.label')}
        </ListSubheader>
        {modes.map((option) => (
          <MenuItem
            key={option.mode}
            selected={mode === option.mode}
            onClick={() => {
              setMode(option.mode);
              close();
            }}
          >
            <ListItemIcon>{option.icon}</ListItemIcon>
            {option.label}
          </MenuItem>
        ))}
        {user && <Divider />}
        {user && (
          <MenuItem
            onClick={() => {
              close();
              signOut().catch((error: unknown) => {
                console.error('[auth] sign out failed', error);
                notify(t('auth.signOutError'), 'error');
              });
            }}
          >
            <ListItemIcon>
              <Logout fontSize="small" />
            </ListItemIcon>
            {t('auth.signOut')}
          </MenuItem>
        )}
      </Menu>
      {user && (
        <ProfileDialog open={editingProfile} user={user} onClose={() => setEditingProfile(false)} />
      )}
    </>
  );
}
