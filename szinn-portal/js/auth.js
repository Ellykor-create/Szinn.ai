const SzinnAuth = {
  currentUser: null,

  async login(email, password) {
    const en = (typeof localStorage !== 'undefined' && localStorage.getItem('szinn_lang') === 'en');
    let res;
    try {
      res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email, password, lang: en ? 'en' : 'nl',
          langPref: (typeof localStorage !== 'undefined' && localStorage.getItem('szinn_lang')) || undefined })
      });
    } catch {
      throw new Error(en
        ? 'No connection to the server. Check your internet connection and try again.'
        : 'Geen verbinding met de server. Controleer je internetverbinding en probeer het opnieuw.');
    }
    let data;
    try {
      data = await res.json();
    } catch {
      throw new Error(en
        ? 'The server gave an unexpected response. Please try again later.'
        : 'De server gaf een onverwacht antwoord. Probeer het later opnieuw.');
    }
    if (!res.ok) throw new Error(data.error || (en ? 'Login failed' : 'Inloggen mislukt'));
    this.currentUser = data;
    return data;
  },

  async logout() {
    try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }); } catch {}
    this.currentUser = null;
    // Uitloggen eindigt op de website (taal volgt de interface).
    window.location.replace(localStorage.getItem('szinn_lang') === 'en' ? '/' : '/nl/');
  },

  isAuthenticated() {
    return !!this.currentUser;
  },

  getUser() {
    return this.currentUser;
  },

  async requireAuth() {
    // Terug-knop na uitloggen haalt de pagina uit de browsercache (bfcache) zonder
    // scripts opnieuw te draaien: dan herladen, zodat deze controle opnieuw loopt.
    if (!this._guarded) {
      this._guarded = true;
      window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    }
    try {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
      if (!res.ok) throw new Error();
      this.currentUser = await res.json();
      // Gereset account (grant, nog geen blueprint): geen dashboard, direct intake.
      if (this.currentUser.mustIntake && !location.pathname.startsWith('/intake')) {
        window.location.href = '/intake';
        return false;
      }
      return true;
    } catch {
      window.location.href = '/portaal/inloggen?next=' + encodeURIComponent(location.pathname + location.search);
      return false;
    }
  },

  async checkSession() {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
      if (!res.ok) return false;
      this.currentUser = await res.json();
      return true;
    } catch {
      return false;
    }
  }
};
