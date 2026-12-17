/* Trendfyr samtykke (Google Consent Mode v2). Deles av trendfyr.no, app.trendfyr.no og demo.trendfyr.no.
   Valget lagres i informasjonskapselen tf_samtykke=ja|nei på .trendfyr.no i 12 måneder.
   Lastes synkront i <head> FØR Google Tag Manager. Åpne valget igjen med en lenke til #samtykke
   eller et element med data-tf-samtykke. */
(function (w, d) {
  if (w.trendfyrSamtykke) return;
  var NAVN = 'tf_samtykke', MAKS = 60 * 60 * 24 * 365;
  var personvern = 'https://trendfyr.no/index.php/personvern/';
  function les() { var m = d.cookie.match(/(?:^|; )tf_samtykke=(ja|nei)/); return m ? m[1] : null; }
  function domene() { var h = location.hostname; return /(^|\.)trendfyr\.no$/.test(h) ? '; domain=.trendfyr.no' : ''; }
  function lagre(v) { d.cookie = NAVN + '=' + v + '; max-age=' + MAKS + '; path=/' + domene() + '; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); }
  function slettGa() {
    d.cookie.split('; ').forEach(function (c) {
      var n = c.split('=')[0];
      if (/^_ga(_|$)|^_gid$|^_gat/.test(n)) {
        d.cookie = n + '=; max-age=0; path=/' + domene();
        d.cookie = n + '=; max-age=0; path=/';
      }
    });
  }
  w.dataLayer = w.dataLayer || [];
  function gtag() { w.dataLayer.push(arguments); }
  var valg = les();
  gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    analytics_storage: valg === 'ja' ? 'granted' : 'denied',
    functionality_storage: 'granted', security_storage: 'granted', wait_for_update: 500
  });
  gtag('set', 'ads_data_redaction', true);

  var css = '#tf-samtykke{position:fixed;z-index:2147483000;left:16px;right:16px;bottom:16px;max-width:620px;margin:0 auto;background:#11132c;color:#eef1fb;border:1px solid #2f3557;border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.35);padding:20px 22px;font:15px/1.55 system-ui,-apple-system,Segoe UI,Arial,sans-serif}#tf-samtykke h2{margin:0 0 6px;font-size:17px;color:#fff;font-weight:700}#tf-samtykke p{margin:0 0 14px;color:#d4d9ec}#tf-samtykke a{color:#a4ecd9}#tf-samtykke .tf-s-knapper{display:flex;gap:10px;flex-wrap:wrap}#tf-samtykke button{flex:1 1 140px;min-height:44px;border-radius:24px;font:600 15px system-ui,-apple-system,Segoe UI,Arial,sans-serif;cursor:pointer;border:1px solid #a4ecd9;background:#a4ecd9;color:#11132c;padding:10px 18px}#tf-samtykke button:focus-visible{outline:3px solid #ffab81;outline-offset:2px}';
  function vis() {
    if (!d.body) return;
    var gml = d.getElementById('tf-samtykke'); if (gml) gml.parentNode.removeChild(gml);
    if (!d.getElementById('tf-samtykke-css')) { var s = d.createElement('style'); s.id = 'tf-samtykke-css'; s.textContent = css; d.head.appendChild(s); }
    var b = d.createElement('section');
    b.id = 'tf-samtykke'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-labelledby', 'tf-s-tittel'); b.setAttribute('aria-live', 'polite');
    b.innerHTML = '<h2 id="tf-s-tittel">Informasjonskapsler</h2><p>Vi vil bruke Google Analytics for å se hvordan Trendfyr brukes, slik at vi kan gjøre tjenesten bedre. Det setter informasjonskapsler i nettleseren din. Vi bruker dem ikke til annonser. Du kan endre valget når som helst. Les mer i <a href="' + personvern + '">personvernerklæringen</a>.</p><div class="tf-s-knapper"><button type="button" data-v="nei">Avslå</button><button type="button" data-v="ja">Godta statistikk</button></div>';
    b.addEventListener('click', function (e) { var v = e.target && e.target.getAttribute && e.target.getAttribute('data-v'); if (v) velg(v); });
    d.body.appendChild(b);
  }
  function velg(v) {
    var forrige = les();
    lagre(v);
    gtag('consent', 'update', { analytics_storage: v === 'ja' ? 'granted' : 'denied' });
    w.dataLayer.push({ event: 'tf_samtykke', samtykke: v });
    if (v === 'nei') slettGa();
    var b = d.getElementById('tf-samtykke'); if (b) b.parentNode.removeChild(b);
    if (v === 'nei' && forrige === 'ja') location.reload();
  }
  w.trendfyrSamtykke = vis;
  d.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('a[href$="#samtykke"],[data-tf-samtykke]') : null;
    if (t) { e.preventDefault(); vis(); }
  });
  if (!valg) {
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', vis); else vis();
  }
})(window, document);
