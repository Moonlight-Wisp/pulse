import { defineConfig } from 'vite';

/* Origine publique du site, connue seulement à la compilation.
   Vercel expose le domaine de production ; à défaut, l'URL du
   déploiement courant. En local, on retombe sur un chemin relatif. */
const origin = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : '';

/* Les robots d'aperçu (réseaux sociaux, messageries) n'exécutent pas
   le JavaScript et résolvent mal les URL relatives : l'adresse de
   l'image de partage doit être absolue dans le HTML livré. */
const ogUrl = {
  name: 'og-absolute-url',
  transformIndexHtml(html) {
    return html.replaceAll('%ORIGIN%', origin);
  },
};

export default defineConfig({
  plugins: [ogUrl],
  server: {
    // Le port vient de l'environnement quand il est fourni, sinon 3200.
    // Coder un port en dur empêche de faire tourner plusieurs projets.
    port: Number(process.env.PORT) || 3200,
    open: false,
  },
  build: { outDir: 'dist' },
});
