import React, { Suspense } from 'react';
import ReactDOM from 'react-dom/client';

// Adresse /c (ou /c/<lien personnel>) : appli client, chargée à part pour que
// le client ne télécharge jamais l'appli de la boutique.
const estClient = /^\/c(\/|$)/.test(window.location.pathname);
const Racine = React.lazy(() => (estClient ? import('./client/ClientApp') : import('./App')));

if (estClient) {
  document.title = 'JOKER Laverie — Mon linge';
  document.body.style.background = '#F2F5FB'; // fond clair, comme l'appli
  const manifeste = document.querySelector('link[rel="manifest"]');
  if (manifeste) manifeste.setAttribute('href', '/manifest-client.json');
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <Suspense fallback={null}>
      <Racine />
    </Suspense>
  </React.StrictMode>
);
