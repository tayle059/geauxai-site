'use client';

import { createAuthClient } from 'better-auth/react';

/** Browser client for the academy's account pages. Same origin as the site, so no baseURL is needed. */
export const authClient = createAuthClient();
