// Cloudflare Worker: liefert das Spiel aus ./public aus und setzt passende Kopfzeilen.
export default {
  async fetch(request, env) {
    const res = await env.ASSETS.fetch(request), h = new Headers(res.headers), p = new URL(request.url).pathname;
    // Three.js und Schriften ändern sich nur bei Updates, der Rest wird per ETag geprüft.
    if (res.ok) h.set('Cache-Control', /^\/(vendor|fonts)\//.test(p) ? 'public, max-age=604800' : 'public, max-age=0, must-revalidate');
    h.set('X-Content-Type-Options', 'nosniff');
    h.set('Referrer-Policy', 'no-referrer');
    h.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'");
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  },
};
