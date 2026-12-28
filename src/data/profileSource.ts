import { type Profile } from '~/domain/types';

import { LiveSource } from './live';
import { subscribeProfile } from './profile';

/**
 * The public profile of the signed-in user, by user, live.
 */
export const profileSource = new LiveSource<null | Profile>((...args) => subscribeProfile(...args));
