'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Re-fetches the current server page every `everyMs` (default 3 s), at most `times` times (default 10),
 * so a notice waiting on a webhook updates by itself. Renders nothing; the timer stops when the parent
 * stops rendering it (for example once the purchase is confirmed) or when the page is left.
 */
export default function AutoRefresh({ everyMs = 3000, times = 10 }: { everyMs?: number; times?: number }) {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

  useEffect(() => {
    let count = 0;
    const timer = setInterval(() => {
      count += 1;
      routerRef.current.refresh();
      if (count >= times) clearInterval(timer);
    }, everyMs);
    return () => clearInterval(timer);
  }, [everyMs, times]);

  return null;
}
