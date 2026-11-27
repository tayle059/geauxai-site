import { getAuth } from '@/lib/auth';

// Resolved per request (not at import) so `next build` needs no environment.
const handler = (request: Request) => getAuth().handler(request);

export { handler as GET, handler as POST };
