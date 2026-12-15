import { use } from 'react';

import { AuthContext, type AuthContextProps } from '~/contexts/auth.context';

export function useAuth(): AuthContextProps {
  return use(AuthContext);
}
