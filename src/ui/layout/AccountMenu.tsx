import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import Logout from '@mui/icons-material/Logout';
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import SettingsBrightnessOutlined from '@mui/icons-material/SettingsBrightnessOutlined';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListSubheader from '@mui/material/ListSubheader';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { useColorScheme } from '@mui/material/styles';
import { type ReactNode, useState } from 'react';

import { signInWithGoogle, signOut } from '~/data/auth';
import { useAuth } from '~/data/hooks';

import { useFeedback } from '../components/Feedback';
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
 * The account and appearance menu in the top bar.
 */
export function AccountMenu(): ReactNode {
  const { user } = useAuth();
  const { mode, setMode } = useColorScheme();
  const signIn = useSignIn();
  const { notify } = useFeedback();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);

  const close = (): void => setAnchor(null);

  return (
    <>
      {user === null && (
        <Button
          variant="contained"
          color="primary"
          size="small"
          onClick={() => signIn()}
          sx={{ mr: 0.5 }}
        >
          {t('auth.signIn')}
        </Button>
      )}
      <IconButton
        aria-label={user ? t('auth.account') : t('theme.label')}
        aria-haspopup="menu"
        aria-expanded={anchor ? 'true' : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        {user ? (
          <Avatar
            src={user.photoURL ?? undefined}
            alt=""
            slotProps={{ img: { referrerPolicy: 'no-referrer' } }}
            sx={{ width: 32, height: 32 }}
          >
            {user.name.charAt(0)}
          </Avatar>
        ) : (
          <SettingsBrightnessOutlined />
        )}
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
