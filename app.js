/* Interface web — Comptabilité Pro Tunisie 2026. */
const UI = {
  KEY: 'compta_pro_tunisie_2026',
  L: null,
  state: null,
  current: 'dashboard',
  pages: [],

  init() {
    this.L = window.ComptaLogic;
    try {
      const saved = localStorage.getItem(this.KEY);
      this.state = saved ? this.L.deserialize(saved) : this.L.createState();
    } catch (e) {
      this.state = this.L.createState();
    }
    this.pages = [
      ['dashboard', '🏠 Tableau de Bord'], ['societe', '🏢 Société'],
      ['clients', '👥 Clients'], ['fournisseurs', '📦 Fournisseurs'],
      ['factures_vente', '📄 Factures de Vente'], ['factures_achat', '🧾 Factures d’Achat'],
      ['devis', '📋 Devis'], ['banque', '💰 Banque'], ['grand_livre', '📒 Grand Livre'],
      ['plan_comptable', '📊 Plan Comptable'], ['immobilisations', '🏭 Immobilisations'],
      ['salaries', '👨‍💼 Salariés'], ['paie', '💵 Bulletins de Paie'],
      ['notes_frais', '📝 Notes de Frais'], ['tva', '🧮 Déclarations TVA'],
      ['tcl', '🏷️ Taxe TCL'], ['is', '🏷 Déclarations IS'],
      ['dps', '🏷 Déclarations DPS'], ['journaux', '🏷 Journaux'],
      ['bilan', '📈 Bilan & Résultat'], ['parametres', '⚙️ Paramètres']
    ];
    document.getElementById('sidebar').innerHTML = this.pages.map(([k, t]) =>
      `<button data-page="${k}" onclick="UI.show('${k}')">${t}</button>`).join('');
    this.show('dashboard');
  },

  save() {
    localStorage.setItem(this.KEY, this.L.serialize(this.state));
    const s = this.state.societe;
    document.getElementById('lblSociete').textContent =
      s ? `🏢 ${s.nom}` : '🏢 Aucune société configurée';
  },
  esc(x) {
    return String(x ?? '').replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  f3(x) { return (Number(x) || 0).toFixed(3); },
  notify(msg, ok = true) {
    const t = document.getElementById('toast');
    t.textContent = (ok ? '✅ ' : '⚠️ ') + msg;
    t.style.background = ok ? 'var(--success)' : 'var(--danger)';
    t.hidden = false;
    clearTimeout(this._tt);
    this._tt = setTimeout(() => { t.hidden = true; }, 3500);
  },
  ask(msg, cb) {
    document.getElementById('modalRoot').innerHTML =
      `<div class="modal-bg"><div class="modal"><h2>Confirmation</h2><p>${this.esc(msg)}</p>
      <div class="modal-actions"><button class="btn" onclick="UI.closeModal()">Non</button>
      <button class="btn btn-success" onclick="UI._yes()">Oui</button></div></div></div>`;
    this._yes = () => { this.closeModal(); cb(); };
  },
  closeModal() { document.getElementById('modalRoot').innerHTML = ''; },
  modal(title, body) {
    document.getElementById('modalRoot').innerHTML =
      `<div class="modal-bg"><div class="modal"><h2>${this.esc(title)}</h2>${body}</div></div>`;
  },
  form(title, fields, onSubmit, wide) {
    const html = fields.map(f => {
      const id = 'f_' + f.name;
      let ctrl;
      if (f.type === 'select') {
        ctrl = `<select id="${id}" name="${f.name}">` +
          (f.options || []).map(o => `<option value="${this.esc(o)}">${this.esc(o)}</option>`).join('') + '</select>';
      } else {
        ctrl = `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${this.esc(f.value ?? '')}">`;
      }
      return `<div class="form-row"><label for="${id}">${this.esc(f.label)}${f.required ? ' *' : ''}</label>${ctrl}</div>`;
    }).join('');
    this.modal(title, `<form id="modalForm">${html}
      <div class="modal-actions"><button type="button" class="btn" onclick="UI.closeModal()">Annuler</button>
      <button type="submit" class="btn btn-success">💾 Valider</button></div></form>`);
    const form = document.getElementById('modalForm');
    if (wide) form.style.minWidth = '600px';
    form.onsubmit = e => {
      e.preventDefault();
      const d = {};
      for (const f of fields) d[f.name] = document.getElementById('f_' + f.name).value.trim();
      const err = onSubmit(d);
      if (err) { this.notify(err, false); return; }
      this.closeModal(); this.save(); this.show(this.current);
    };
  },
  table(cols, rows) {
    if (!rows.length) return '<p class="muted">Aucune donnée.</p>';
    return '<table><thead><tr>' + cols.map((c, i) =>
      `<th class="${typeof c === 'object' && c.num ? 'num' : ''}">${this.esc(typeof c === 'object' ? c.t : c)}</th>`
    ).join('') + '</tr></thead><tbody>' + rows.map(r =>
      '<tr>' + r.map((v, i) => `<td class="${typeof cols[i] === 'object' && cols[i].num ? 'num' : ''}">${v}</td>`).join('') + '</tr>'
    ).join('') + '</tbody></table>';
  },
  show(page) {
    this.current = page;
    document.querySelectorAll('#sidebar button').forEach(b =>
      b.classList.toggle('active', b.dataset.page === page));
    const fn = this['page_' + page];
    if (!fn) return;
    const out = fn.call(this);
    document.getElementById('content').innerHTML =
      `<h1>${this.esc(this.pages.find(p => p[0] === page)[1])}</h1>` + out;
  }
};
UI.page_dashboard = function () {
  const s = this.state, b = this.L.bilan(s);
  const encaisse = s.factures_vente.filter(f => f.statut === 'Payée')
    .reduce((a, f) => a + f.ttc - f.rs_montant, 0);
  const tvaDue = s.declarations_tva.reduce((a, d) => a + d.tva_a_payer, 0);
  return `<div class="kpis">
    <div class="kpi"><span>Solde bancaire</span><b>${this.f3(s.comptes_bancaires[0]?.solde)} DT</b></div>
    <div class="kpi"><span>Encaissements ventes</span><b>${this.f3(encaisse)} DT</b></div>
    <div class="kpi"><span>Écritures / Mouvements</span><b>${s.ecritures.length} / ${s.mouvements_bancaires.length}</b></div>
    <div class="kpi"><span>Résultat comptable</span><b>${this.f3(b.resultat)} DT</b></div>
    <div class="kpi"><span>TVA déclarée</span><b>${this.f3(tvaDue)} DT</b></div>
  </div>
  <div class="card"><h2>⚡ Raccourcis Rapides</h2>
    <button class="btn btn-accent" onclick="UI.show('societe')">🏢 Configurer la Société</button>
    <button class="btn btn-accent" onclick="UI.show('factures_vente')">➕ Nouvelle Facture</button>
    <button class="btn btn-accent" onclick="UI.show('banque')">💳 Saisie Banque</button>
    <button class="btn btn-accent" onclick="UI.show('bilan')">📈 Bilan Annuel</button>
    <button class="btn" onclick="UI.show('parametres')">📘 Télécharger le tutoriel</button>
  </div>
  <div class="card"><h2>Premiers pas sur une base vierge</h2>
    <ol><li>Configurer la <b>Société</b> (Matricule Fiscal, capital, exercice 2026).</li>
    <li>Créer les <b>Clients</b>, <b>Fournisseurs</b> et le <b>Compte bancaire</b> (solde initial 50000 DT).</li>
    <li>Saisir les documents du tutoriel, puis déclarer TVA / TCL / IS.</li>
    <li>Faire une <b>Sauvegarde JSON</b> dans ⚙️ Paramètres à la fin de chaque séance.</li></ol>
    <p class="warn">⚠️ Les données sont stockées uniquement dans ce navigateur : pensez à exporter régulièrement votre sauvegarde.</p>
  </div>`;
};

UI.page_societe = function () {
  const d = this.state.societe || {};
  const fields = [
    ['Raison sociale *', 'nom'], ['Forme juridique', 'forme_juridique'],
    ['Matricule Fiscal', 'matricule_fiscal'], ['Capital social (DT)', 'capital'],
    ['Adresse', 'adresse'], ['Code postal', 'code_postal'], ['Ville', 'ville'],
    ['Téléphone', 'telephone'], ['Email', 'email'],
    ['Date de création', 'date_creation'], ['Début exercice', 'exercice_debut'], ['Fin exercice', 'exercice_fin']
  ];
  return `<div class="card"><h2>Informations Générales</h2>
    ${fields.map(([l, k]) => `<div class="form-row"><label>${l}</label>
      <span>${this.esc(d[k] || '—')}</span></div>`).join('')}
    <button class="btn btn-accent" onclick="UI.editSociete()">✏️ Modifier / Renseigner la Société</button>
  </div>`;
};
UI.editSociete = function () {
  const d = this.state.societe || {};
  this.form('Configuration de la Société', [
    { name: 'nom', label: 'Raison sociale', required: true, value: d.nom },
    { name: 'forme_juridique', label: 'Forme juridique', value: d.forme_juridique },
    { name: 'matricule_fiscal', label: 'Matricule Fiscal', value: d.matricule_fiscal },
    { name: 'capital', label: 'Capital social (DT)', value: d.capital },
    { name: 'adresse', label: 'Adresse', value: d.adresse },
    { name: 'code_postal', label: 'Code postal', value: d.code_postal },
    { name: 'ville', label: 'Ville', value: d.ville },
    { name: 'telephone', label: 'Téléphone', value: d.telephone },
    { name: 'email', label: 'Email', value: d.email },
    { name: 'date_creation', label: 'Date de création', value: d.date_creation },
    { name: 'exercice_debut', label: 'Début exercice', value: d.exercice_debut },
    { name: 'exercice_fin', label: 'Fin exercice', value: d.exercice_fin }
  ], x => this.L.saveSociete(this.state, x) || (this.notify('Société enregistrée !'), null));
};
UI.page_clients = function () {
  const rows = this.state.clients.map(c => [c.code, c.nom, c.contact || '', c.ville || '',
    `<button class="btn btn-danger" onclick="UI.delTiers('clients',${c.id})">🗑️</button>`]);
  return `<div class="toolbar"><button class="btn btn-success" onclick="UI.addClient()">➕ Nouveau Client</button></div>
    <div class="card">${this.table(['Code', 'Nom / Raison sociale', 'Contact', 'Ville', ''], rows)}</div>`;
};
UI.addClient = function () {
  this.form('Fiche Client', ['Code *', 'Nom / Raison sociale *', 'Contact', 'Matricule Fiscal',
    'Adresse', 'Ville', 'Téléphone', 'Email'].map((l, i) => ({
      label: l, name: ['code', 'nom', 'contact', 'matricule_fiscal', 'adresse', 'ville', 'telephone', 'email'][i],
      required: i < 2
    })), x => this.L.addClient(this.state, x));
};
UI.delTiers = function (key, id) {
  this.ask('Supprimer ce tiers ?', () => {
    this.state[key] = this.state[key].filter(x => x.id !== id);
    this.save(); this.show(this.current);
  });
};
UI.page_fournisseurs = function () {
  const rows = this.state.fournisseurs.map(c => [c.code, c.nom, c.contact || '', c.ville || '',
    `<button class="btn btn-danger" onclick="UI.delTiers('fournisseurs',${c.id})">🗑️</button>`]);
  return `<div class="toolbar"><button class="btn btn-success" onclick="UI.addFournisseur()">➕ Nouveau Fournisseur</button></div>
    <div class="card">${this.table(['Code', 'Nom', 'Contact', 'Ville', ''], rows)}</div>`;
};
UI.addFournisseur = function () {
  this.form('Fiche Fournisseur', ['Code *', 'Nom *', 'Contact', 'Matricule Fiscal',
    'Adresse', 'Ville', 'Téléphone', 'Email'].map((l, i) => ({
      label: l, name: ['code', 'nom', 'contact', 'matricule_fiscal', 'adresse', 'ville', 'telephone', 'email'][i],
      required: i < 2
    })), x => this.L.addFournisseur(this.state, x));
};
UI.page_banque = function () {
  const s = this.state;
  const cpts = s.comptes_bancaires.map(c => [c.nom, c.banque || '', c.iban || '', c.bic || '',
    { t: this.f3(c.solde) + ' DT', num: true },
    `<button class="btn btn-danger" onclick="UI.delBanque(${c.id})">🗑️</button>`]);
  const movs = s.mouvements_bancaires.slice().reverse().map(m => [m.date_mouvement, m.libelle,
    { t: this.f3(m.debit), num: true }, { t: this.f3(m.credit), num: true },
    { t: this.f3(m.solde), num: true },
    `<button class="btn btn-danger" onclick="UI.delMouvement(${m.id})">🗑️</button>`]);
  return `<div class="toolbar">
    <button class="btn btn-success" onclick="UI.addBanque()">➕ Nouveau Compte</button>
    <button class="btn btn-accent" onclick="UI.addMouvement()">💸 Nouveau Mouvement</button>
    <button class="btn" onclick="UI.exportCsv('mouvements_bancaires',['date_mouvement','libelle','debit','credit','solde'],'mouvements.csv')">📤 Exporter CSV</button>
  </div><div class="card"><h2>Comptes bancaires</h2>
    ${this.table(['Nom', 'Banque', 'IBAN', 'BIC', { t: 'Solde', num: true }, ''], cpts)}</div>
  <div class="card"><h2>Mouvements bancaires</h2>
    ${this.table(['Date', 'Libellé', { t: 'Débit', num: true }, { t: 'Crédit', num: true },
      { t: 'Solde', num: true }, ''], movs)}</div>`;
};
UI.addBanque = function () {
  this.form('Nouveau Compte Bancaire', [
    { name: 'nom', label: 'Nom du compte', required: true },
    { name: 'banque', label: 'Banque' }, { name: 'iban', label: 'IBAN' },
    { name: 'bic', label: 'BIC' }, { name: 'solde', label: 'Solde initial (DT)', value: '0' }
  ], x => this.L.addBanque(this.state, x));
};
UI.delBanque = function (id) {
  this.ask('Supprimer ce compte bancaire et ses mouvements ?', () => {
    this.state.comptes_bancaires = this.state.comptes_bancaires.filter(x => x.id !== id);
    this.state.mouvements_bancaires = this.state.mouvements_bancaires.filter(x => x.compte_id !== id);
    this.save(); this.show(this.current);
  });
};
UI.addMouvement = function () {
  const s = this.state;
  if (!s.comptes_bancaires.length) return this.notify("Créez d'abord un compte bancaire !", false);
  this.form('Nouveau Mouvement Bancaire', [
    { name: 'compte_id', label: 'Compte bancaire', type: 'select',
      options: s.comptes_bancaires.map(c => String(c.id)) },
    { name: 'date', label: 'Date', value: this.L.today() },
    { name: 'libelle', label: 'Libellé', required: true },
    { name: 'debit', label: "Débit (sortie d'argent)", value: '0' },
    { name: 'credit', label: "Crédit (entrée d'argent)", value: '0' },
    { name: 'compte_contrepartie', label: 'Compte de contrepartie', type: 'select',
      options: s.plan_comptable.map(p => `${p.numero} - ${p.libelle}`) }
  ], x => this.L.addMouvementLibre(this.state, x));
};
UI.delMouvement = function (id) {
  this.ask('Supprimer ce mouvement bancaire ?', () => {
    this.L.delMouvement(this.state, id); this.save(); this.show(this.current);
  });
};
UI.page_devis = function () {
  const cli = id => this.state.clients.find(c => c.id === id)?.nom || '';
  const rows = this.state.devis.map(d => [d.numero, d.date_devis, cli(d.client_id), d.objet,
    { t: this.f3(d.ht), num: true }, { t: this.f3(d.tva), num: true },
    { t: this.f3(d.ttc), num: true }, d.statut,
    d.statut === 'En attente' ? `<button class="btn btn-accent" onclick="UI.transformDevis(${d.id})">📄 Transformer en Facture</button>` : '']);
  return `<div class="toolbar"><button class="btn btn-success" onclick="UI.addDevis()">➕ Nouveau Devis</button></div>
    <div class="card">${this.table(['N°', 'Date', 'Client', 'Objet', { t: 'HT', num: true },
      { t: 'TVA', num: true }, { t: 'TTC', num: true }, 'Statut', ''], rows)}</div>`;
};
UI.addDevis = function () {
  const s = this.state;
  if (!s.clients.length) return this.notify("Créez d'abord un client !", false);
  this.form('Nouveau Devis', [
    { name: 'client_id', label: 'Client', type: 'select', options: s.clients.map(c => String(c.id)) },
    { name: 'date', label: 'Date', value: this.L.today() },
    { name: 'validite', label: 'Validité (jours)', value: '30' },
    { name: 'objet', label: 'Objet' },
    { name: 'ht', label: 'Montant HT (DT)' },
    { name: 'tva_taux', label: 'Taux TVA %', type: 'select', options: this.L.TVA_TAUX, value: '19' }
  ], x => this.L.addDevis(this.state, x));
};
UI.transformDevis = function (id) {
  this.L.transformDevis(this.state, id);
  this.notify('Devis transformé en facture !'); this.save(); this.show(this.current);
};
UI.page_factures_vente = function () {
  const s = this.state, cli = id => s.clients.find(c => c.id === id)?.nom || '';
  const rows = s.factures_vente.map(f => [f.numero, f.date_facture, cli(f.client_id), f.objet,
    { t: this.f3(f.ht), num: true }, { t: this.f3(f.tva), num: true },
    { t: this.f3(f.ttc), num: true }, { t: this.f3(f.rs_montant), num: true },
    { t: this.f3(f.net !== undefined ? f.net : f.ttc - f.rs_montant), num: true }, f.statut,
    (f.statut !== 'Payée' ? `<button class="btn btn-success" onclick="UI.payerVente(${f.id})">💵 Marquer Payée</button>` : '') +
    ` <button class="btn btn-danger" onclick="UI.delVente(${f.id})">🗑️</button>`]);
  return `<div class="toolbar"><button class="btn btn-success" onclick="UI.addVente()">➕ Nouvelle Facture</button></div>
    <div class="card">${this.table(['N°', 'Date', 'Client', 'Objet', { t: 'HT', num: true },
      { t: 'TVA', num: true }, { t: 'TTC', num: true }, { t: 'RS', num: true },
      { t: 'Net', num: true }, 'Statut', ''], rows)}</div>
    <p class="muted">💡 RS = (TTC − droits de timbre) × taux / 100 ; RS subie = créance fiscale (compte 425600 au Débit), à imputer sur l’IS de l’année suivante.</p>`;
};
UI.payerVente = function (id) {
  const err = this.L.marquerPayeeVente(this.state, id);
  if (err) return this.notify(err, false);
  this.notify('Facture marquée payée et solde bancaire actualisé !'); this.save(); this.show(this.current);
};
UI.delVente = function (id) {
  this.ask('Supprimer cette facture, ses écritures et ses mouvements ?', () => {
    this.L.delFactureVente(this.state, id); this.save(); this.show(this.current);
  });
};
UI.addVente = function () {
  const s = this.state;
  if (!s.clients.length) return this.notify("Créez d'abord un client !", false);
  const cpts7 = s.plan_comptable.filter(p => p.classe === '7').map(p => `${p.numero} - ${p.libelle}`);
  this.modal('📄 Nouvelle Facture de Vente', `<form id="fvForm">
    <div class="form-row"><label>Client *</label><select id="fv_client">${s.clients.map(c =>
      `<option value="${c.id}">${this.esc(c.nom)}</option>`).join('')}</select></div>
    <div class="form-row"><label>Mode paiement</label><select id="fv_mode">
      <option>Espèces</option><option>Chèque</option><option>Virement</option><option>Carte</option><option>Traite</option></select></div>
    <div class="form-row"><label>Date</label><input id="fv_date" value="${this.L.today()}"></div>
    <div class="form-row"><label>Échéance</label><input id="fv_ech" value="${this.L.addDays(this.L.today(), 30)}"></div>
    <div class="form-row"><label>Objet</label><input id="fv_objet"></div>
    <div class="form-row"><label>Compte produit</label><select id="fv_prod">${cpts7.map(p =>
      `<option>${this.esc(p)}</option>`).join('')}</select></div>
    <h2>Lignes de la facture</h2>
    <div class="form-row"><label>Désignation</label><input id="fv_des" style="width:300px">
      <label style="min-width:55px">Qté</label><input id="fv_qte" value="1" style="width:65px">
      <label style="min-width:65px">P.U. HT</label><input id="fv_pu" style="width:85px">
      <label style="min-width:55px">TVA %</label><select id="fv_tva">${this.L.TVA_TAUX.map(t =>
        `<option${t === '19' ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <button type="button" class="btn btn-success" onclick="UI.addLigne()">➕ Ajouter la ligne</button></div>
    <table id="fv_lignes"><thead><tr><th>Désignation</th><th>Qté</th><th>P.U. HT</th><th>TVA %</th><th class="num">Montant HT</th><th></th></tr></thead><tbody></tbody></table>
    <h2>Totaux</h2>
    <div class="form-row"><label>Remise (DT)</label><input id="fv_remise" value="0" style="width:80px">
      <label><input type="checkbox" id="fv_timbre"> Droits de timbre (1 DT)</label>
      <label>RS %</label><select id="fv_rs">${this.L.RS_TAUX.map(t =>
        `<option>${t}</option>`).join('')}</select>
      <label><input type="checkbox" id="fv_rs_on"> Appliquer ?</label></div>
    <p id="fv_totaux" class="warn"></p>
    <div class="modal-actions"><button type="button" class="btn" onclick="UI.closeModal()">Annuler</button>
      <button type="submit" class="btn btn-success">💾 Enregistrer la facture</button></div></form>`);
  this._lignes = [];
  ['fv_remise', 'fv_timbre', 'fv_rs', 'fv_rs_on'].forEach(id =>
    document.getElementById(id).addEventListener('change', () => UI.calcLignes()));
  document.getElementById('fvForm').onsubmit = e => {
    e.preventDefault();
    const d = { client_id: document.getElementById('fv_client').value,
      date: document.getElementById('fv_date').value.trim(),
      date_echeance: document.getElementById('fv_ech').value.trim(),
      objet: document.getElementById('fv_objet').value.trim(),
      compte_produit: document.getElementById('fv_prod').value.split(' - ')[0],
      mode_paiement: document.getElementById('fv_mode').value,
      remise: document.getElementById('fv_remise').value,
      timbre: document.getElementById('fv_timbre').checked,
      rs_applique: document.getElementById('fv_rs_on').checked,
      rs_taux: document.getElementById('fv_rs').value, lignes: this._lignes };
    const err = this.L.addFactureVente(this.state, d);
    if (err) return this.notify(err, false);
    this.notify('Facture enregistrée !'); this.closeModal(); this.save(); this.show(this.current);
  };
};
UI.renderLignes = function () {
  document.querySelector('#fv_lignes tbody').innerHTML = this._lignes.map((l, i) =>
    `<tr><td>${this.esc(l.designation)}</td><td>${this.esc(l.qte)}</td><td>${this.esc(l.pu)}</td>
    <td>${this.esc(l.tva_taux)}</td><td class="num">${this.f3(l.qte * l.pu)}</td>
    <td><button type="button" class="btn btn-danger" onclick="UI.delLigne(${i})">🗑️</button></td></tr>`).join('');
  this.calcLignes();
};
UI.addLigne = function () {
  const des = document.getElementById('fv_des').value.trim();
  if (!des) return this.notify('Désignation obligatoire !', false);
  this._lignes.push({ designation: des, qte: document.getElementById('fv_qte').value,
    pu: document.getElementById('fv_pu').value, tva_taux: document.getElementById('fv_tva').value });
  document.getElementById('fv_des').value = ''; document.getElementById('fv_pu').value = '';
  document.getElementById('fv_qte').value = '1';
  this.renderLignes();
};
UI.delLigne = function (i) { this._lignes.splice(i, 1); this.renderLignes(); };
UI.calcLignes = function () {
  const c = this.L.calcFactureVente({ lignes: this._lignes,
    remise: document.getElementById('fv_remise').value,
    timbre: document.getElementById('fv_timbre').checked,
    rs_applique: document.getElementById('fv_rs_on').checked,
    rs_taux: document.getElementById('fv_rs').value });
  document.getElementById('fv_totaux').textContent =
    `HT: ${this.f3(c.ht)} DT | TVA: ${this.f3(c.tva)} DT | Timbre: ${this.f3(c.droits_timbre)} DT | ` +
    `RS: ${this.f3(c.rs_montant)} DT | TTC: ${this.f3(c.ttc)} DT | Net à payer: ${this.f3(c.net)} DT`;
};
UI.page_factures_achat = function () {
  const f = x => this.state.fournisseurs.find(c => c.id === x)?.nom || '';
  const rows = this.state.factures_achat.map(a => [a.numero, a.date_facture, f(a.fournisseur_id), a.objet,
    { t: this.f3(a.ht), num: true }, { t: this.f3(a.tva), num: true },
    { t: this.f3(a.ttc), num: true }, { t: this.f3(a.rs_montant), num: true }, a.statut,
    (a.statut !== 'Payée' ? `<button class="btn btn-success" onclick="UI.payerAchat(${a.id})">💵 Marquer Payée</button>` : '') +
    ` <button class="btn btn-danger" onclick="UI.delAchat(${a.id})">🗑️</button>`]);
  return `<div class="toolbar"><button class="btn btn-success" onclick="UI.addAchat()">➕ Nouvelle Facture Achat</button></div>
    <div class="card">${this.table(['N°', 'Date', 'Fournisseur', 'Objet', { t: 'HT', num: true },
      { t: 'TVA', num: true }, { t: 'TTC', num: true }, { t: 'RS', num: true }, 'Statut', ''], rows)}</div>`;
};
UI.addAchat = function () {
  const s = this.state;
  if (!s.fournisseurs.length) return this.notify("Créez d'abord un fournisseur !", false);
  this.form('Nouvelle Facture d’Achat', [
    { name: 'fournisseur_id', label: 'Fournisseur', type: 'select', options: s.fournisseurs.map(c => String(c.id)) },
    { name: 'date', label: 'Date', value: this.L.today() },
    { name: 'date_echeance', label: 'Échéance', value: this.L.addDays(this.L.today(), 30) },
    { name: 'objet', label: 'Objet' },
    { name: 'compte_charge', label: 'Compte de charge', type: 'select',
      options: s.plan_comptable.filter(p => p.classe === '6').map(p => `${p.numero} - ${p.libelle}`) },
    { name: 'ht', label: 'Montant HT (DT)' },
    { name: 'tva_taux', label: 'Taux TVA %', type: 'select', options: this.L.TVA_TAUX, value: '19' },
    { name: 'rs_taux', label: 'Retenue à la source (RS) %', type: 'select', options: this.L.RS_TAUX, value: '0' },
    { name: 'mode_paiement', label: 'Mode de paiement', type: 'select',
      options: ['Espèces', 'Chèque', 'Virement', 'Traite'] }
  ], x => this.L.addFactureAchat(this.state, x));
};
UI.payerAchat = function (id) {
  const err = this.L.marquerPayeeAchat(this.state, id);
  if (err) return this.notify(err, false);
  this.notify("Facture d'achat payée !"); this.save(); this.show(this.current);
};
UI.delAchat = function (id) {
  this.ask('Supprimer cette facture et ses mouvements ?', () => {
    this.L.delFactureAchat(this.state, id); this.save(); this.show(this.current);
  });
};
UI.page_immobilisations = function () {
  const rows = this.state.immobilisations.map(im => [im.libelle, im.date_acquisition,
    { t: this.f3(im.valeur_acquisition), num: true }, im.duree_amortissement + ' ans',
    { t: this.f3(im.amortissement_annuel), num: true },
    { t: this.f3(im.valeur_nette), num: true },
    `<button class="btn btn-danger" onclick="UI.delImmo(${im.id})">🗑️</button>`]);
  return `<div class="toolbar"><button class="btn btn-success" onclick="UI.addImmo()">➕ Nouvelle Immobilisation</button></div>
    <div class="card">${this.table(['Libellé', 'Acquisition', { t: 'Valeur', num: true },
      'Durée', { t: 'Amort./an', num: true }, { t: 'Valeur nette', num: true }, ''], rows)}</div>`;
};
UI.addImmo = function () {
  this.form('Nouvelle Immobilisation', [
    { name: 'libelle', label: 'Libellé', required: true },
    { name: 'date_acquisition', label: 'Date acquisition (AAAA-MM-JJ)', value: this.L.today() },
    { name: 'valeur', label: "Valeur d'acquisition (DT)" },
    { name: 'duree', label: 'Durée amortissement (années)', value: '5' },
    { name: 'compte', label: 'Compte immobilisation', value: '240000' }
  ], x => this.L.addImmo(this.state, x));
};
UI.delImmo = function (id) {
  this.ask('Supprimer cette immobilisation et son mouvement bancaire ?', () => {
    this.L.delImmo(this.state, id); this.save(); this.show(this.current);
  });
};
UI.page_salaries = function () {
  const rows = this.state.salaries.map(p => [p.matricule, p.nom, p.prenom || '', p.poste || '',
    { t: this.f3(p.salaire_brut), num: true }, p.type_contrat || '', p.date_entree || '',
    `<button class="btn btn-danger" onclick="UI.delSalarie(${p.id})">🗑️</button>`]);
  return `<div class="toolbar"><button class="btn btn-success" onclick="UI.addSalarie()">➕ Nouveau Salarié</button></div>
    <div class="card">${this.table(['Matricule', 'Nom', 'Prénom', 'Poste',
      { t: 'Brut (DT)', num: true }, 'Contrat', 'Entrée', ''], rows)}</div>`;
};
UI.addSalarie = function () {
  this.form('Nouveau Salarié', [
    { name: 'matricule', label: 'Matricule', required: true },
    { name: 'nom', label: 'Nom', required: true }, { name: 'prenom', label: 'Prénom' },
    { name: 'date_naissance', label: 'Date naissance' },
    { name: 'numero_ss', label: 'N° Sécurité sociale' },
    { name: 'date_entree', label: 'Date entrée', value: this.L.today() },
    { name: 'poste', label: 'Poste' },
    { name: 'salaire_brut', label: 'Salaire brut (DT)' },
    { name: 'type_contrat', label: 'Type contrat (CDI/CDD)', value: 'CDI' },
    { name: 'iban', label: 'IBAN' }
  ], x => this.L.addSalarie(this.state, x));
};
UI.delSalarie = function (id) {
  this.ask('Supprimer ce salarié ?', () => {
    this.state.salaries = this.state.salaries.filter(x => x.id !== id);
    this.save(); this.show(this.current);
  });
};
UI.page_paie = function () {
  const nom = id => { const p = this.state.salaries.find(x => x.id === id); return p ? `${p.nom} ${p.prenom || ''}` : ''; };
  const rows = this.state.bulletins_paie.map(b => [nom(b.salaried_id), b.mois + '/' + b.annee,
    { t: this.f3(b.salaire_brut), num: true }, { t: this.f3(b.cn), num: true },
    { t: this.f3(b.csg), num: true }, { t: this.f3(b.irpp), num: true },
    { t: this.f3(b.charges_salariales), num: true }, { t: this.f3(b.charges_patronales), num: true },
    { t: this.f3(b.net_a_payer), num: true }, b.date_paiement || '—',
    b.date_paiement ? '' : `<button class="btn btn-accent" onclick="UI.payerSalaire(${b.id})">✅ Salaire versé</button>`]);
  return `<div class="toolbar"><button class="btn btn-success" onclick="UI.addBulletin()">➕ Nouveau Bulletin</button></div>
    <div class="card">${this.table(['Salarié', 'Mois', { t: 'Brut', num: true }, { t: 'CNSS', num: true },
      { t: 'CSG', num: true }, { t: 'IRPP', num: true }, { t: 'Ch. sal.', num: true },
      { t: 'Ch. patro.', num: true }, { t: 'Net', num: true }, 'Date paiement', ''], rows)}</div>
    <p class="muted">💡 CNSS 9,18 % · CSG 0,34 % · IRPP progressif au-delà de 5820 DT de base imposable · Charges patronales 16,57 %.</p>`;
};
UI.addBulletin = function () {
  const s = this.state;
  if (!s.salaries.length) return this.notify("Créez d'abord un salarié !", false);
  const sal = s.salaries[0];
  this.form('Nouveau Bulletin de Paie', [
    { name: 'salaried_id', label: 'Salarié', type: 'select', options: s.salaries.map(x => String(x.id)) },
    { name: 'mois', label: 'Mois', type: 'select', options: Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')), value: this.L.today().slice(5, 7) },
    { name: 'annee', label: 'Année', value: this.L.today().slice(0, 4) },
    { name: 'salaire_brut', label: 'Salaire brut (DT)', value: String(sal.salaire_brut) },
    { name: 'taux_salarial', label: 'Taux charges salariales %', value: '9.18' },
    { name: 'taux_patronal', label: 'Taux charges patronales %', value: '16.57' }
  ], x => this.L.addBulletin(this.state, x));
};
UI.payerSalaire = function (id) {
  this.L.payerSalaire(this.state, id);
  this.notify('Salaire versé et solde bancaire actualisé !'); this.save(); this.show(this.current);
};
UI.page_notes_frais = function () {
  const rows = this.state.notes_frais.map(n => [n.employe, n.date_frais, n.categorie || '', n.libelle,
    { t: this.f3(n.montant_ht), num: true }, { t: this.f3(n.tva), num: true },
    { t: this.f3(n.ttc), num: true }, n.statut,
    n.statut !== 'Remboursée' ? `<button class="btn btn-accent" onclick="UI.rembourserNote(${n.id})">💵 Rembourser</button>` : '']);
  return `<div class="toolbar"><button class="btn btn-success" onclick="UI.addNote()">➕ Nouvelle Note</button></div>
    <div class="card">${this.table(['Employé', 'Date', 'Catégorie', 'Libellé',
      { t: 'HT', num: true }, { t: 'TVA', num: true }, { t: 'TTC', num: true }, 'Statut', ''], rows)}</div>
    <p class="muted">💡 Seules les notes au statut « Remboursée » entrent dans la TVA déductible mensuelle. Le remboursement crédite la Caisse (530000), pas la banque.</p>`;
};
UI.addNote = function () {
  this.form('Nouvelle Note de Frais', [
    { name: 'employe', label: 'Employé', required: true },
    { name: 'date', label: 'Date', value: this.L.today() },
    { name: 'categorie', label: 'Catégorie' },
    { name: 'libelle', label: 'Libellé' },
    { name: 'montant_ht', label: 'Montant HT', value: '0' },
    { name: 'tva', label: 'TVA', value: '0' },
    { name: 'compte_charge', label: 'Compte de charge', type: 'select',
      options: this.state.plan_comptable.filter(p => p.classe === '6').map(p => `${p.numero} - ${p.libelle}`) }
  ], x => this.L.addNoteFrais(this.state, x));
};
UI.rembourserNote = function (id) {
  this.L.rembourserNote(this.state, id);
  this.notify('Note de frais remboursée !'); this.save(); this.show(this.current);
};
UI.page_tva = function () {
  const rows = this.state.declarations_tva.slice().sort((a, b) => b.periode.localeCompare(a.periode))
    .map(d => [d.periode, { t: this.f3(d.tva_collectee), num: true },
      { t: this.f3(d.tva_deductible), num: true }, { t: this.f3(d.tva_a_payer), num: true },
      { t: this.f3(d.credit_tva), num: true }, d.statut]);
  const y = this.L.today().slice(0, 4), m = this.L.today().slice(5, 7);
  return `<div class="card"><h2>Calcul mensuel</h2>
    <div class="toolbar"><label>Mois :</label><select id="tva_mois">${Array.from({ length: 12 },
      (_, i) => String(i + 1).padStart(2, '0')).map(x =>
        `<option${x === m ? ' selected' : ''}>${x}</option>`).join('')}</select>
    <label>Année :</label><input id="tva_an" value="${y}" style="width:80px">
    <button class="btn btn-accent" onclick="UI.calcTva()">🧮 Calculer</button>
    <button class="btn btn-success" onclick="UI.saveTva()">💾 Enregistrer la déclaration</button>
    <span id="tva_res"></span></div></div>
    <div class="card"><h2>Historique des Déclarations</h2>
    ${this.table(['Période', { t: 'TVA collectée', num: true }, { t: 'TVA déductible', num: true },
      { t: 'TVA à payer', num: true }, { t: 'Crédit', num: true }, 'Statut'], rows)}</div>
    <p class="muted">💡 La TVA déductible inclut les factures d’achat ET les notes de frais remboursées du mois. Chaque déclaration crée les écritures OD-TVA-période au 28.</p>`;
};
UI.periodeTva = function () {
  return document.getElementById('tva_an').value.trim() + '-' + document.getElementById('tva_mois').value;
};
UI.calcTva = function () {
  const c = this.L.calcTva(this.state, this.periodeTva());
  document.getElementById('tva_res').textContent =
    `TVA collectée: ${this.f3(c.collectee)} | déductible: ${this.f3(c.deductible)} | ` +
    `à payer: ${this.f3(c.a_payer)} | crédit: ${this.f3(c.credit)}`;
  return c;
};
UI.saveTva = function () {
  const per = this.periodeTva(), err = this.L.saveTva(this.state, per, false);
  if (err === 'EXISTS') return this.ask(`La déclaration TVA ${per} existe déjà.\nVoulez-vous la remplacer ?`,
    () => { this.L.saveTva(this.state, per, true); this.notify(`Déclaration TVA ${per} remplacée !`); this.save(); this.show(this.current); });
  this.calcTva(); this.notify(`Déclaration TVA ${per} enregistrée !`); this.save(); this.show(this.current);
};
UI.page_tcl = function () {
  const rows = this.state.declarations_tcl.slice().sort((a, b) => b.periode.localeCompare(a.periode))
    .map(d => [d.periode, { t: this.f3(d.ca_ttc), num: true },
      { t: this.f3(d.tcl_a_payer), num: true }, d.statut,
      `<button class="btn btn-danger" onclick="UI.delTcl('${d.periode}')">🗑️</button>`]);
  const y = this.L.today().slice(0, 4), m = this.L.today().slice(5, 7);
  return `<div class="card"><h2>Déclaration TCL</h2>
    <div class="toolbar"><label>Mois :</label><select id="tcl_mois">${Array.from({ length: 12 },
      (_, i) => String(i + 1).padStart(2, '0')).map(x =>
        `<option${x === m ? ' selected' : ''}>${x}</option>`).join('')}</select>
    <label>Année :</label><input id="tcl_an" value="${y}" style="width:80px">
    <label>Taux % :</label><input id="tcl_taux" value="0.2" style="width:65px">
    <button class="btn btn-success" onclick="UI.saveTcl()">💾 Calculer et enregistrer</button>
    <span id="tcl_res"></span></div>
    <p class="warn">⚠️ Taux légal tunisien pour le CA local : 0,2 % (l’appli bureau proposait 0,1 % par défaut ; ici c’est déjà corrigé à 0,2 %).</p>
    </div><div class="card"><h2>Historique TCL</h2>
    ${this.table(['Période', { t: 'CA TTC', num: true }, { t: 'TCL à payer', num: true }, 'Statut', ''], rows)}</div>
    <p class="muted">💡 La TCL n’entraîne aucune écriture comptable : elle est chargée au compte 678000 lors du paiement.</p>`;
};
UI.saveTcl = function () {
  const per = document.getElementById('tcl_an').value.trim() + '-' + document.getElementById('tcl_mois').value;
  const taux = document.getElementById('tcl_taux').value;
  const err = this.L.saveTcl(this.state, per, taux, false);
  if (err === 'EXISTS') return this.ask(`La déclaration TCL ${per} existe déjà.\nVoulez-vous la remplacer ?`,
    () => { this.L.saveTcl(this.state, per, taux, true); this.notify(`Déclaration TCL ${per} remplacée !`); this.save(); this.show(this.current); });
  const c = this.L.calcTcl(this.state, per, taux);
  document.getElementById('tcl_res').textContent = `CA TTC: ${this.f3(c.ca_ttc)} DT → TCL: ${this.f3(c.tcl_a_payer)} DT`;
  this.notify(`Déclaration TCL ${per} enregistrée !`); this.save(); this.show(this.current);
};
UI.delTcl = function (per) {
  this.ask(`Supprimer la déclaration TCL du ${per} ?`, () => {
    this.L.delTcl(this.state, per); this.save(); this.show(this.current);
  });
};
UI.page_is = function () {
  const rows = this.state.declarations_is.map(d => [d.periode, d.exercice,
    { t: this.f3(d.resultat_comptable), num: true }, { t: this.f3(d.redressement), num: true },
    { t: this.f3(d.produits_extras), num: true }, { t: this.f3(d.charges_non_deductibles), num: true },
    { t: this.f3(d.benefit_imposable), num: true }, { t: this.f3(d.taux_applique), num: true },
    { t: this.f3(d.impot_net), num: true }, d.statut,
    `<button class="btn btn-danger" onclick="UI.delIs(${d.id})">🗑️</button>`]);
  return `<div class="toolbar"><button class="btn btn-success" onclick="UI.addIs()">➕ Nouvelle Déclaration IS</button></div>
    <div class="card"><h2>Historique des Déclarations IS</h2>
    ${this.table(['Période', 'Exercice', { t: 'Résultat', num: true }, { t: 'Redress.', num: true },
      { t: 'Produits extras', num: true }, { t: 'Charges non déd.', num: true },
      { t: 'Bénéfice imposable', num: true }, { t: 'Taux %', num: true },
      { t: 'Impôt net', num: true }, 'Statut', ''], rows)}</div>
    <p class="muted">💡 IS = 25 % du bénéfice, déclaré et payé l’année suivante. Les certificats RS subis (compte 425600 au Débit) s’imputent sur l’IS à payer.</p>`;
};
UI.addIs = function () {
  const b = this.L.bilan(this.state);
  this.form('Nouvelle Déclaration IS', [
    { name: 'periode', label: 'Période', value: '2026-12', required: true },
    { name: 'exercice', label: 'Exercice', value: '2026' },
    { name: 'resultat_comptable', label: 'Résultat comptable', value: this.f3(b.resultat) },
    { name: 'redressement', label: 'Redressement', value: '0' },
    { name: 'produits_extras', label: 'Produits extras', value: '0' },
    { name: 'charges_non_deductibles', label: 'Charges non déductibles', value: '0' },
    { name: 'taux_applique', label: 'Taux appliqué (%)', value: '25' },
    { name: 'statut', label: 'Statut', value: 'déclarée' }
  ], x => (this.L.saveIs(this.state, x), null));
};
UI.delIs = function (id) {
  this.ask('Supprimer cette déclaration IS ?', () => {
    this.state.declarations_is = this.state.declarations_is.filter(x => x.id !== id);
    this.save(); this.show(this.current);
  });
};
UI.page_dps = function () {
  const rows = this.state.declarations_dps.map(d => [d.periode, d.fournisseur,
    { t: this.f3(d.montant_ttc), num: true }, { t: this.f3(d.montant_rs), num: true },
    d.date_paiement, d.statut,
    `<button class="btn btn-danger" onclick="UI.delDps(${d.id})">🗑️</button>`]);
  return `<div class="toolbar"><button class="btn btn-success" onclick="UI.addDps()">➕ Nouvelle DPS</button></div>
    <div class="card">${this.table(['Période', 'Fournisseur', { t: 'Montant TTC', num: true },
      { t: 'RS retenue', num: true }, 'Date paiement', 'Statut', ''], rows)}</div>
    <p class="muted">💡 La DPS déclare les RS retenues sur paiements à des fournisseurs. Si toutes les factures d’achat ont RS = 0, aucune DPS n’est nécessaire.</p>`;
};
UI.addDps = function () {
  this.form('Nouvelle DPS', [
    { name: 'periode', label: 'Période', value: this.L.today().slice(0, 7) },
    { name: 'fournisseur', label: 'Fournisseur' },
    { name: 'montant_ttc', label: 'Montant TTC payé', value: '0' },
    { name: 'montant_rs', label: 'Montant RS retenue', value: '0' },
    { name: 'date_paiement', label: 'Date paiement', value: this.L.today() },
    { name: 'statut', label: 'Statut', value: 'Déclarée' }
  ], x => (this.L.saveDps(this.state, x), null));
};
UI.delDps = function (id) {
  this.ask('Supprimer cette DPS ?', () => {
    this.state.declarations_dps = this.state.declarations_dps.filter(x => x.id !== id);
    this.save(); this.show(this.current);
  });
};
UI.page_journaux = function () {
  const rows = this.state.journaux.map(j => [j.code, j.libelle,
    this.state.ecritures.filter(e => e.journal === j.code).length]);
  return `<div class="card">${this.table(['Code', 'Libellé', { t: 'Écritures', num: true }], rows)}</div>`;
};
UI.page_plan_comptable = function () {
  const rows = this.state.plan_comptable.map(p => [p.numero, p.libelle, 'Classe ' + p.classe,
    `<button class="btn btn-danger" onclick="UI.delCompte('${p.numero}')">🗑️</button>`]);
  return `<div class="toolbar"><button class="btn btn-success" onclick="UI.addCompte()">➕ Nouveau Compte</button></div>
    <div class="card">${this.table(['N°', 'Libellé', 'Classe', ''], rows)}</div>
    <p class="muted">💡 37 comptes sont créés automatiquement ; le capital de la Société apparaît au Crédit de 101000 dans le Grand Livre (aucune écriture manuelle nécessaire).</p>`;
};
UI.addCompte = function () {
  this.form('Nouveau Compte', [
    { name: 'numero', label: 'Numéro', required: true },
    { name: 'libelle', label: 'Libellé', required: true },
    { name: 'classe', label: 'Classe (1 à 7)', value: '6' }
  ], x => {
    if (this.state.plan_comptable.some(p => p.numero === x.numero)) return 'Ce compte existe déjà !';
    this.state.plan_comptable.push({ numero: x.numero, libelle: x.libelle, classe: x.classe });
    return null;
  });
};
UI.delCompte = function (numero) {
  this.ask(`Supprimer le compte ${numero} ?`, () => {
    this.state.plan_comptable = this.state.plan_comptable.filter(p => p.numero !== numero);
    this.save(); this.show(this.current);
  });
};
UI.page_grand_livre = function () {
  const s = this.state;
  const filtre = document.getElementById('gl_filtre')?.value || '';
  const rows = s.ecritures.filter(e => !filtre || e.compte.startsWith(filtre))
    .sort((a, b) => a.date_ecriture.localeCompare(b.date_ecriture) || a.id - b.id);
  let solde = 0;
  const lignes = rows.map(e => {
    solde = this.L.r3(solde + e.debit - e.credit);
    return [e.date_ecriture, e.journal, e.piece, e.compte, this.esc(e.libelle),
      { t: this.f3(e.debit), num: true }, { t: this.f3(e.credit), num: true },
      { t: this.f3(solde), num: true }];
  });
  return `<div class="card"><div class="toolbar"><label>Compte :</label>
    <input id="gl_filtre" placeholder="ex. 445000" value="${this.esc(filtre)}" style="width:130px">
    <button class="btn btn-accent" onclick="UI.show('grand_livre')">🔍 Filtrer</button>
    <button class="btn" onclick="UI.exportCsv('ecritures',['journal','date_ecriture','numero','compte','libelle','debit','credit','piece'],'ecritures.csv')">📤 Exporter CSV</button>
    </div>
    ${this.table(['Date', 'Journal', 'Pièce', 'Compte', 'Libellé',
      { t: 'Débit', num: true }, { t: 'Crédit', num: true }, { t: 'Solde', num: true }], lignes)}</div>`;
};
UI.page_bilan = function () {
  const b = this.L.bilan(this.state), s = this.state;
  const capital = s.societe ? s.societe.capital : 0;
  const rows = b.rows.map(r => [r.compte, this.esc(r.libelle),
    { t: this.f3(r.debit), num: true }, { t: this.f3(r.credit), num: true },
    { t: this.f3(r.solde), num: true }]);
  rows.unshift(['101000', 'Capital social (Société)', { t: '0.000', num: true },
    { t: this.f3(capital), num: true }, { t: this.f3(-capital), num: true }]);
  return `<div class="card"><h2>Synthèse par classe de comptes</h2>
    ${this.table(['COMPTE', 'LIBELLÉ', { t: 'DÉBIT', num: true },
      { t: 'CRÉDIT', num: true }, { t: 'SOLDE', num: true }], rows)}
    <pre>TOTAL PRODUITS (classe 7) :  ${this.f3(b.produits)} DT
TOTAL CHARGES  (classe 6) :  ${this.f3(b.charges)} DT
--------------------------------------------------
RÉSULTAT DE L'EXERCICE    :  ${this.f3(b.resultat)} DT  → ${b.resultat >= 0 ? 'BÉNÉFICE' : 'PERTE'}
ÉQUILIBRE                 :  D ${this.f3(b.totalD)} = C ${this.f3(b.totalC)} DT</pre></div>`;
};
UI.page_parametres = function () {
  const s = this.state;
  return `<div class="card"><h2>Sauvegarde & Export</h2>
    <p class="muted">Base locale du navigateur (clé : ${this.KEY}) · ${s.ecritures.length} écritures · ${s.mouvements_bancaires.length} mouvements.</p>
    <div class="toolbar">
      <button class="btn btn-success" onclick="UI.backup()">💾 Sauvegarder la base (JSON)</button>
      <button class="btn btn-accent" onclick="document.getElementById('importFile').click()">📥 Restaurer une sauvegarde</button>
      <input type="file" id="importFile" accept=".json" hidden onchange="UI.restore(event)">
      <button class="btn" onclick="UI.exportCsv('ecritures',['journal','date_ecriture','numero','compte','libelle','debit','credit','piece'],'ecritures.csv')">📤 Exporter les écritures (CSV)</button>
      <button class="btn" onclick="UI.exportCsv('factures_vente',['numero','date_facture','objet','ht','tva','droits_timbre','ttc','statut'],'factures_vente.csv')">📤 Exporter les factures de vente (CSV)</button>
      <button class="btn" onclick="UI.exportCsv('clients',['code','nom','contact','ville','telephone','email'],'clients.csv')">📤 Exporter les clients (CSV)</button>
    </div>
    <p><a href="Tutoriel Complet - Version Tunisie 2026 (SARL TechPro Services).docx" download>📘 Télécharger le tutoriel complet (.docx)</a></p>
    <hr><button class="btn btn-danger" onclick="UI.reset()">🗑️ Remettre la base à vierge</button>
    </div>`;
};
UI.download = function (name, content, mime) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: mime }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
UI.backup = function () {
  this.download(`comptabilite_backup_${this.L.today()}.json`, this.L.serialize(this.state), 'application/json');
  this.notify('Sauvegarde téléchargée !');
};
UI.restore = function (e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      this.state = this.L.deserialize(reader.result);
      this.save(); this.show(this.current);
      this.notify('Sauvegarde restaurée !');
    } catch (err) { this.notify('Fichier invalide : ' + err.message, false); }
  };
  reader.readAsText(file);
};
UI.exportCsv = function (table, cols, filename) {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const lines = [cols.join(';')].concat(this.state[table].map(r => cols.map(c => q(r[c])).join(';')));
  this.download(filename, '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  this.notify('Export CSV terminé !');
};
UI.reset = function () {
  this.ask('Effacer TOUTES les données locales et repartir de la base vierge ?', () => {
    this.state = this.L.createState(); this.save(); this.show('dashboard');
    this.notify('Base remise à vierge !');
  });
};
