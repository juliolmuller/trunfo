import { use } from 'react';

import { AuthContext, type AuthContextProps } from '~/contexts';

export function useAuth(): AuthContextProps {
  return use(AuthContext);
}
