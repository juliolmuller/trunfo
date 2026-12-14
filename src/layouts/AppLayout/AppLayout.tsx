import { Box, Stack } from '@mui/material';
import { type ReactNode, useState } from 'react';
import { Outlet } from 'react-router';

import { Loading } from '~/components';
import { useAuth } from '~/helpers';

import { AppBar } from './AppBar';
import { Drawer } from './Drawer';
import { DrawerHeader } from './DrawerHeader';

export function AppLayout(): ReactNode {
  const { isLoading } = useAuth();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  function handleDrawerOpen(): void {
    setIsDrawerOpen(true);
  }

  function handleDrawerClose(): void {
    setIsDrawerOpen(false);
  }

  return (
    <Stack sx={{ height: 'inherit' }}>
      <AppBar onOpenDrawer={handleDrawerOpen} />
      <Drawer open={isDrawerOpen} onClose={handleDrawerClose} />

      <Box
        sx={{
          flexGrow: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 1,
          px: [1, 2, 3],
          mt: 4,
          mb: [4, 6],
        }}
        component="main"
      >
        <DrawerHeader />
        {isLoading ? <Loading /> : <Outlet />}
      </Box>
    </Stack>
  );
}
