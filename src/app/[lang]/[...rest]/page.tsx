import { notFound } from "next/navigation";

/**
 * Catch-all: any URL that matches no page ends up here and renders
 * app/[lang]/not-found.tsx (inside the normal navbar/footer layout),
 * in the visitor's language.
 *
 * `instant = false`: this route always calls notFound(), so it can never be
 * statically prerendered — Next.js 16's Cache Components mode tries anyway
 * on every dev-server start/build and logs a noisy (but harmless)
 * NEXT_HTTP_ERROR_FALLBACK;404 for it. Marking it non-instant tells Next.js
 * to skip prerendering this one and just run it at request time, which is
 * all it ever does anyway.
 */
export const instant = false;

export default function CatchAll() {
  notFound();
}
