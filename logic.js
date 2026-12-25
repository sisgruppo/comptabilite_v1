/* Logique métier — Comptabilité Pro, version Tunisie 2026 (DT, TVA 19 %, RS tunisienne). */
(function (root) {
  'use strict';

  const PLAN = [
    ['101000', 'Capital social', '1'], ['106000', 'Réserves', '1'],
    ['120000', "Résultat de l'exercice", '1'], ['164000', 'Emprunts bancaires', '1'],
    ['218000', 'Matériel et outillage', '2'], ['222000', 'Installations techniques', '2'],
    ['240000', 'Matériel informatique', '2'], ['401000', 'Fournisseurs', '4'],
    ['411000', 'Clients', '4'], ['421000', 'Personnel - Rémunérations dues', '4'],
    ['425600', 'Retenue à la source (RS)', '4'], ['431000', 'CNSS', '4'],
    ['445000', 'TVA à payer', '4'], ['445660', 'TVA déductible', '4'],
    ['445710', 'TVA collectée', '4'], ['448700', 'Droits de timbre à percevoir', '4'],
    ['512000', 'Banque', '5'], ['530000', 'Caisse', '5'],
    ['606000', 'Achats non stockés', '6'], ['606300', 'Fournitures informatiques', '6'],
    ['613000', 'Locations', '6'], ['615000', 'Entretien et réparations', '6'],
    ['616000', "Primes d'assurances", '6'], ['622600', 'Honoraires', '6'],
    ['623000', 'Publicité', '6'], ['624000', 'Transports', '6'],
    ['626000', 'Frais de télécommunications', '6'], ['627000', 'Services bancaires', '6'],
    ['641000', 'Salaires', '6'], ['645000', 'Charges sociales', '6'],
    ['661000', "Charges d'intérêts", '6'], ['678000', 'Autres impôts et taxes (TCL)', '6'],
    ['681000', 'Dotations aux amortissements', '6'], ['706000', 'Prestations de services', '7'],
    ['707000', 'Ventes de marchandises', '7'], ['708000', 'Produits accessoires', '7'],
    ['758000', 'Produits divers', '7']
  ];
  const JOURNAUX = [
    ['AC', 'Achats'], ['AN', 'À Nouveau'], ['BQ', 'Banque'], ['CA', 'Caisse'],
    ['OD', 'Opérations Diverses'], ['PA', 'Paie'], ['VE', 'Ventes']
  ];
  const TVA_TAUX = ['0', '7', '13', '19'];
  const RS_TAUX = ['0', '0.5', '1', '1.5', '3', '5', '10', '15', '20', '25'];

  const r3 = x => Math.round((Number(x) + Number.EPSILON) * 1000) / 1000;
  const r2 = x => Math.round((Number(x) + Number.EPSILON) * 100) / 100;
  const num = (v, d = 0) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : d; };
  const pad = n => String(n).padStart(2, '0');
  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function addDays(dateStr, days) {
    const d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function nextId(list) { return list.reduce((m, r) => Math.max(m, r.id || 0), 0) + 1; }
  function libelleCompte(state, code) {
    const p = state.plan_comptable.find(x => x.numero === code);
    return p ? p.libelle : '';
  }
  function createState() {
    return {
      societe: null,
      plan_comptable: PLAN.map(([numero, libelle, classe]) => ({ numero, libelle, classe })),
      journaux: JOURNAUX.map(([code, libelle]) => ({ code, libelle })),
      clients: [], fournisseurs: [], comptes_bancaires: [], mouvements_bancaires: [],
      ecritures: [], devis: [], factures_vente: [], factures_achat: [],
      immobilisations: [], salaries: [], bulletins_paie: [], notes_frais: [],
      declarations_tva: [], declarations_tcl: [], declarations_is: [], declarations_dps: []
    };
  }
  function addEcriture(s, journal, date, piece, compte, libelle, debit, credit) {
    const n = s.ecritures.filter(e => e.journal === journal).length + 1;
    s.ecritures.push({
      id: nextId(s.ecritures), journal, date_ecriture: date, numero: n,
      compte, libelle: libelle || piece, debit: r3(debit), credit: r3(credit), piece
    });
  }
  function addMouvement(s, compteId, date, libelle, debit, credit, origine) {
    const m = {
      id: nextId(s.mouvements_bancaires), compte_id: compteId, date_mouvement: date,
      libelle, debit: r3(debit), credit: r3(credit), origine: origine || '',
      solde: 0
    };
    s.mouvements_bancaires.push(m);
    const c = s.comptes_bancaires.find(x => x.id === compteId);
    if (c) c.solde = r3(c.solde - m.debit + m.credit);
    m.solde = c ? c.solde : r3(m.credit - m.debit);
    return m;
  }
  function supprimerMouvementsParMotif(s, motif) {
    for (const m of s.mouvements_bancaires.filter(x => x.libelle.includes(motif))) {
      const c = s.comptes_bancaires.find(x => x.id === m.compte_id);
      if (c) c.solde = r3(c.solde - m.credit + m.debit);
    }
    s.mouvements_bancaires = s.mouvements_bancaires.filter(x => !x.libelle.includes(motif));
  }
  function supprimerEcrituresParPiece(s, piece) {
    s.ecritures = s.ecritures.filter(e => !String(e.piece).includes(piece));
  }
  function genNumero(s, key, prefix, date) {
    const year = (date || today()).slice(0, 4);
    const list = s[key] || [];
    const max = list.reduce((m, x) => {
      const match = String(x.numero).match(/(\d+)$/);
      return match ? Math.max(m, parseInt(match[1], 10)) : m;
    }, 0);
    return `${prefix}-${year}-${String(max + 1).padStart(4, '0')}`;
  }
  function calculerIRPPETCNSS(brut) {
    const cnss = r2(brut * 0.0918);
    const csg = r2(brut * 0.0034);
    const base = brut - cnss - csg;
    let irpp = 0;
    if (base > 5820) {
      const restant = base - 5820;
      irpp = restant * 0.07 + (restant > 14000 ? (restant - 14000) * 0.06 : 0);
    }
    irpp = r2(irpp);
    return { brut, cnss_salariale: cnss, csg, irpp, net_a_payer: r2(base - irpp) };
  }
  function saveSociete(s, d) {
    if (!d.nom || !String(d.nom).trim()) return 'La raison sociale est obligatoire !';
    s.societe = {
      nom: String(d.nom).trim(), forme_juridique: d.forme_juridique || '',
      matricule_fiscal: d.matricule_fiscal || '', capital: num(d.capital),
      adresse: d.adresse || '', code_postal: d.code_postal || '', ville: d.ville || '',
      telephone: d.telephone || '', email: d.email || '',
      date_creation: d.date_creation || '', exercice_debut: d.exercice_debut || '',
      exercice_fin: d.exercice_fin || ''
    };
    return null;
  }
  function addClient(s, d) {
    if (!d.code || !d.nom) return 'Code et nom obligatoires !';
    if (s.clients.some(x => x.code === d.code)) return 'Ce code client existe déjà !';
    s.clients.push({ id: nextId(s.clients), ...d });
    return null;
  }
  function addFournisseur(s, d) {
    if (!d.code || !d.nom) return 'Code et nom obligatoires !';
    if (s.fournisseurs.some(x => x.code === d.code)) return 'Ce code fournisseur existe déjà !';
    s.fournisseurs.push({ id: nextId(s.fournisseurs), ...d });
    return null;
  }
  function addBanque(s, d) {
    if (!d.nom) return 'Nom du compte obligatoire !';
    s.comptes_bancaires.push({ id: nextId(s.comptes_bancaires), nom: d.nom,
      banque: d.banque || '', iban: d.iban || '', bic: d.bic || '', solde: r3(num(d.solde)) });
    return null;
  }
  function addMouvementLibre(s, d) {
    if (!s.comptes_bancaires.length) return "Créez d'abord un compte bancaire !";
    if (!d.libelle || !String(d.libelle).trim()) return 'Libellé obligatoire !';
    const deb = num(d.debit), cred = num(d.credit);
    if (deb === 0 && cred === 0) return 'Saisissez un montant !';
    const date = d.date || today();
    const cid = Number(d.compte_id) || s.comptes_bancaires[0].id;
    const ctp = (d.compte_contrepartie || '').split(' - ')[0] || '411000';
    const ne = `BQ-${Date.now()}`;
    addMouvement(s, cid, date, d.libelle, deb, cred, 'Manuel');
    if (deb > 0) {
      addEcriture(s, 'BQ', date, ne, '512000', d.libelle, 0, deb);
      addEcriture(s, 'BQ', date, ne, ctp, d.libelle, deb, 0);
    } else {
      addEcriture(s, 'BQ', date, ne, '512000', d.libelle, cred, 0);
      addEcriture(s, 'BQ', date, ne, ctp, d.libelle, 0, cred);
    }
    return null;
  }
  function delMouvement(s, id) {
    const m = s.mouvements_bancaires.find(x => x.id === Number(id));
    if (!m) return;
    const c = s.comptes_bancaires.find(x => x.id === m.compte_id);
    if (c) c.solde = r3(c.solde - m.credit + m.debit);
    s.mouvements_bancaires = s.mouvements_bancaires.filter(x => x.id !== m.id);
  }
  function addDevis(s, d) {
    if (!d.client_id) return 'Sélectionnez un client !';
    const ht = num(d.ht), tva = r3(ht * num(d.tva_taux, 19) / 100);
    s.devis.push({ id: nextId(s.devis), numero: genNumero(s, 'devis', 'DV', d.date),
      client_id: Number(d.client_id), date_devis: d.date || today(),
      validite: d.validite || '30', objet: d.objet || '', ht, tva,
      ttc: r3(ht + tva), statut: 'En attente' });
    return null;
  }
  function transformDevis(s, id, dateJour) {
    const d = s.devis.find(x => x.id === Number(id));
    if (!d || d.statut !== 'En attente') return 'Devis introuvable ou déjà traité !';
    const dj = dateJour || today();
    const numero = genNumero(s, 'factures_vente', 'FV', dj);
    s.factures_vente.push({ id: nextId(s.factures_vente), numero,
      client_id: d.client_id, date_facture: dj, date_echeance: addDays(dj, 30),
      objet: `[Devis ${d.numero}] ${d.objet || ''}`, tva_taux: 19, remise: 0,
      ht: d.ht, tva: d.tva, ttc: d.ttc, net: d.ttc, droits_timbre: 0, rs_applique: 0,
      rs_taux: 0, rs_montant: 0, statut: 'En attente', mode_paiement: 'Virement',
      date_paiement: '', notes: `Devis ${d.numero}` });
    const ne = `VE-${numero}`;
    addEcriture(s, 'VE', d.date_devis, ne, '411000', `Facture ${numero}`, d.ttc, 0);
    addEcriture(s, 'VE', d.date_devis, ne, '706000', `Facture ${numero}`, 0, d.ht);
    if (d.tva > 0) addEcriture(s, 'VE', d.date_devis, ne, '445710', `TVA ${numero}`, 0, d.tva);
    d.statut = 'Facturé';
    return null;
  }
  function calcFactureVente(data) {
    const ht = (data.lignes || []).reduce((a, l) => a + r3(num(l.qte, 1) * num(l.pu)), 0);
    const tva = (data.lignes || []).reduce(
      (a, l) => a + r3(r3(num(l.qte, 1) * num(l.pu)) * num(l.tva_taux, 19) / 100), 0);
    const remise = num(data.remise);
    const timbre = data.timbre ? 1 : 0;
    const ttc_avant = r3((ht - remise) + tva);
    const rs = (data.rs_applique && num(data.rs_taux)) ? r3(ttc_avant * num(data.rs_taux) / 100) : 0;
    const ttc = r3(ttc_avant + timbre);
    return { ht: r3(ht - remise), tva, droits_timbre: timbre, ttc,
      rs_montant: rs, net: r3(ttc - rs) };
  }
  function addFactureVente(s, d) {
    if (!d.client_id) return 'Sélectionnez un client !';
    if (!d.lignes || !d.lignes.length) return 'Ajoutez au moins une ligne facturée !';
    const c = calcFactureVente(d);
    const numero = genNumero(s, 'factures_vente', 'FV', d.date);
    const f = { id: nextId(s.factures_vente), numero, client_id: Number(d.client_id),
      date_facture: d.date || today(), date_echeance: d.date_echeance || addDays(d.date || today(), 30),
      objet: d.objet || '', tva_taux: 19, remise: num(d.remise),
      compte_produit: d.compte_produit || '706000',
      ...c, rs_taux: d.rs_applique ? num(d.rs_taux) : 0,
      rs_applique: d.rs_applique ? 1 : 0, statut: 'En attente',
      mode_paiement: d.mode_paiement || 'Virement', date_paiement: '', notes: d.notes || '' };
    s.factures_vente.push(f);
    const ne = `VE-${numero}`;
    addEcriture(s, 'VE', f.date_facture, ne, '411000', `Facture ${numero}`, f.ttc, 0);
    addEcriture(s, 'VE', f.date_facture, ne, f.compte_produit, `Facture ${numero}`, 0, f.ht);
    if (f.tva > 0) addEcriture(s, 'VE', f.date_facture, ne, '445710', `TVA ${numero}`, 0, f.tva);
    if (f.droits_timbre > 0) addEcriture(s, 'VE', f.date_facture, ne, '448700', `Timbre ${numero}`, 0, f.droits_timbre);
    return null;
  }
  function marquerPayeeVente(s, id, dateJour) {
    const f = s.factures_vente.find(x => x.id === Number(id));
    if (!f) return 'Facture introuvable !';
    if (f.statut === 'Payée') return 'Déjà payée !';
    const dpai = dateJour || today();
    f.statut = 'Payée'; f.date_paiement = dpai;
    const net = f.net !== undefined ? f.net : r3(f.ttc - f.rs_montant);
    const ne = `BQ-REG-${f.numero}`;
    addEcriture(s, 'BQ', f.date_facture, ne, '512000', `Règlement ${f.numero}`, net, 0);
    addEcriture(s, 'BQ', f.date_facture, ne, '411000', `Lettrage ${f.numero}`, 0, f.ttc);
    if (f.rs_montant > 0) addEcriture(s, 'BQ', f.date_facture, ne, '425600', `RS sur facture ${f.numero}`, f.rs_montant, 0);
    if (s.comptes_bancaires.length)
      addMouvement(s, s.comptes_bancaires[0].id, dpai,
        `Règlement facture ${f.numero} (RS: ${f.rs_montant.toFixed(3)} DT)`, 0, net, 'Rapproché');
    return null;
  }
  function delFactureVente(s, id) {
    const f = s.factures_vente.find(x => x.id === Number(id));
    if (!f) return;
    supprimerEcrituresParPiece(s, f.numero);
    supprimerMouvementsParMotif(s, f.numero);
    s.factures_vente = s.factures_vente.filter(x => x.id !== f.id);
  }
  function addFactureAchat(s, d) {
    if (!d.fournisseur_id) return 'Sélectionnez un fournisseur !';
    const ht = num(d.ht);
    const tva = r3(ht * num(d.tva_taux, 19) / 100);
    const ttc = r3(ht + tva);
    const rs = r3(ttc * num(d.rs_taux) / 100);
    const numero = genNumero(s, 'factures_achat', 'FA', d.date);
    const f = { id: nextId(s.factures_achat), numero, fournisseur_id: Number(d.fournisseur_id),
      date_facture: d.date || today(), date_echeance: d.date_echeance || addDays(d.date || today(), 30),
      objet: d.objet || '', compte_charge: d.compte_charge || '606000',
      ht, tva, ttc, rs_taux: num(d.rs_taux), rs_montant: rs,
      statut: 'En attente', mode_paiement: d.mode_paiement || 'Virement', date_paiement: '' };
    s.factures_achat.push(f);
    const ne = `AC-${numero}`;
    addEcriture(s, 'AC', f.date_facture, ne, f.compte_charge, `Facture ${numero}`, ht, 0);
    addEcriture(s, 'AC', f.date_facture, ne, '445660', `TVA ${numero}`, tva, 0);
    addEcriture(s, 'AC', f.date_facture, ne, '401000', `Facture ${numero}`, 0, ttc);
    return null;
  }
  function marquerPayeeAchat(s, id, dateJour) {
    const f = s.factures_achat.find(x => x.id === Number(id));
    if (!f) return 'Facture introuvable !';
    if (f.statut === 'Payée') return 'Déjà payée !';
    const net = r3(f.ttc - f.rs_montant), dpai = dateJour || today();
    f.statut = 'Payée'; f.date_paiement = dpai;
    const ne = `BQ-REG-${f.numero}`;
    addEcriture(s, 'BQ', f.date_facture, ne, '401000', `Paiement ${f.numero}`, net, 0);
    addEcriture(s, 'BQ', f.date_facture, ne, '512000', `Règlement ${f.numero}`, 0, net);
    if (s.comptes_bancaires.length)
      addMouvement(s, s.comptes_bancaires[0].id, dpai, `Paiement facture ${f.numero}`, net, 0, 'Paie');
    return null;
  }
  function delFactureAchat(s, id) {
    const f = s.factures_achat.find(x => x.id === Number(id));
    if (!f) return;
    supprimerEcrituresParPiece(s, f.numero);
    supprimerMouvementsParMotif(s, f.numero);
    s.factures_achat = s.factures_achat.filter(x => x.id !== f.id);
  }
  function addImmo(s, d) {
    if (!d.libelle) return 'Libellé obligatoire !';
    const valeur = num(d.valeur), duree = Math.max(1, parseInt(d.duree, 10) || 5);
    const compte = d.compte || '240000';
    const date = d.date_acquisition || today();
    s.immobilisations.push({ id: nextId(s.immobilisations), libelle: d.libelle,
      date_acquisition: date, valeur_acquisition: valeur,
      amortissement_annuel: r3(valeur / duree), duree_amortissement: duree,
      type_amortissement: 'Linéaire', compte_immobilisation: compte,
      compte_amortissement: '28' + compte.slice(1), valeur_nette: valeur });
    const ne = `OD-IMMO-${Date.now()}`;
    addEcriture(s, 'OD', date, ne, compte, d.libelle, valeur, 0);
    addEcriture(s, 'OD', date, ne, '512000', d.libelle, 0, valeur);
    if (s.comptes_bancaires.length)
      addMouvement(s, s.comptes_bancaires[0].id, date,
        `Achat immobilisation : ${d.libelle}`, valeur, 0, 'Paie');
    return null;
  }
  function delImmo(s, id) {
    const im = s.immobilisations.find(x => x.id === Number(id));
    if (!im) return;
    s.immobilisations = s.immobilisations.filter(x => x.id !== im.id);
    s.ecritures = s.ecritures.filter(e => !(e.journal === 'OD' && e.piece.startsWith('OD-IMMO-') && e.libelle === im.libelle));
    supprimerMouvementsParMotif(s, `Achat immobilisation : ${im.libelle}`);
  }
  function addSalarie(s, d) {
    if (!d.matricule || !d.nom) return 'Matricule et nom obligatoires !';
    if (s.salaries.some(x => x.matricule === d.matricule)) return 'Ce matricule existe déjà !';
    s.salaries.push({ id: nextId(s.salaries), ...d, salaire_brut: num(d.salaire_brut) });
    return null;
  }
  function addBulletin(s, d) {
    const sal = s.salaries.find(x => x.id === Number(d.salaried_id));
    if (!sal) return 'Sélectionnez un salarié !';
    const brut = num(d.salaire_brut, sal.salaire_brut);
    const t1 = num(d.taux_salarial, 9.18), t2 = num(d.taux_patronal, 16.57);
    const calc = calculerIRPPETCNSS(brut);
    const cs = r3(calc.cnss_salariale + calc.csg + calc.irpp);
    const cp = r3(brut * t2 / 100);
    const annee = d.annee || today().slice(0, 4), mois = pad(d.mois || today().slice(5, 7));
    const ne = `PA-${annee}${mois}-${sal.matricule}`;
    const date = `${annee}-${mois}-28`;
    s.bulletins_paie.push({ id: nextId(s.bulletins_paie), salaried_id: sal.id,
      mois, annee, salaire_brut: brut, charges_salariales: cs, charges_patronales: cp,
      cn: calc.cnss_salariale, csg: calc.csg, irpp: calc.irpp,
      net_imposable: calc.net_a_payer, net_a_payer: calc.net_a_payer, date_paiement: '' });
    addEcriture(s, 'PA', date, ne, '641000', `Salaire ${mois}/${annee}`, brut, 0);
    addEcriture(s, 'PA', date, ne, '421000', `Net à payer ${mois}/${annee}`, 0, calc.net_a_payer);
    addEcriture(s, 'PA', date, ne, '431000', `Charges sociales ${mois}/${annee}`, 0, cs);
    addEcriture(s, 'PA', date, ne, '645000', `Charges patronales ${mois}/${annee}`, cp, 0);
    addEcriture(s, 'PA', date, ne, '431000', `CNSS patronale ${mois}/${annee}`, 0, cp);
    return null;
  }
  function payerSalaire(s, bulletinId, dateJour) {
    const b = s.bulletins_paie.find(x => x.id === Number(bulletinId));
    if (!b) return;
    const date = dateJour || today(), net = b.net_a_payer;
    const ne = `PA-PAI-${Date.now()}`;
    const sal = s.salaries.find(x => x.id === b.salaried_id);
    const lib = `Virement salaire ${sal ? sal.nom + ' ' + (sal.prenom || '') : ''} - ${b.mois}/${b.annee}`;
    addEcriture(s, 'BQ', date, ne, '421000', lib, net, 0);
    addEcriture(s, 'BQ', date, ne, '512000', lib, 0, net);
    if (s.comptes_bancaires.length) addMouvement(s, s.comptes_bancaires[0].id, date, lib, net, 0, 'Paie');
    b.date_paiement = date;
  }
  function addNoteFrais(s, d) {
    if (!d.employe) return 'Employé obligatoire !';
    const ht = num(d.montant_ht), tva = num(d.tva);
    s.notes_frais.push({ id: nextId(s.notes_frais), employe: d.employe,
      date_frais: d.date || today(), categorie: d.categorie || '', libelle: d.libelle || '',
      montant_ht: ht, tva, ttc: r3(ht + tva), compte_charge: d.compte_charge || '606000',
      statut: 'En attente', date_remboursement: '' });
    return null;
  }
  function rembourserNote(s, id, dateJour) {
    const n = s.notes_frais.find(x => x.id === Number(id));
    if (!n || n.statut === 'Remboursée') return;
    const date = dateJour || today(), ne = `CA-NF-${n.id}`;
    n.statut = 'Remboursée'; n.date_remboursement = date;
    addEcriture(s, 'CA', date, ne, '606000', `Frais ${n.employe} - ${n.libelle}`, n.montant_ht, 0);
    addEcriture(s, 'CA', date, ne, '445660', `TVA frais ${n.libelle}`, n.tva, 0);
    addEcriture(s, 'CA', date, ne, '530000', `Remboursement ${n.libelle}`, 0, n.ttc);
  }
  function calcTva(s, periode) {
    const coll = r3(s.factures_vente.filter(f => f.date_facture.startsWith(periode))
      .reduce((a, f) => a + f.tva, 0));
    const ach = s.factures_achat.filter(f => f.date_facture.startsWith(periode))
      .reduce((a, f) => a + f.tva, 0);
    const nf = s.notes_frais.filter(n => n.statut === 'Remboursée' && n.date_frais.startsWith(periode))
      .reduce((a, n) => a + n.tva, 0);
    const ded = r3(ach + nf);
    const diff = r3(coll - ded);
    return { periode, collectee: coll, deductible: ded,
      a_payer: diff > 0 ? diff : 0, credit: diff < 0 ? -diff : 0 };
  }
  function saveTva(s, periode, replace) {
    const exists = s.declarations_tva.some(d => d.periode === periode);
    if (exists && !replace) return 'EXISTS';
    if (exists) {
      s.declarations_tva = s.declarations_tva.filter(d => d.periode !== periode);
      s.ecritures = s.ecritures.filter(e => e.piece !== `OD-TVA-${periode}`);
    }
    const c = calcTva(s, periode), ne = `OD-TVA-${periode}`, date = periode + '-28';
    s.declarations_tva.push({ periode, date_limite: date, tva_collectee: c.collectee,
      tva_deductible: c.deductible, tva_a_payer: c.a_payer, credit_tva: c.credit,
      statut: 'Déclarée', date_paiement: '' });
    addEcriture(s, 'OD', date, ne, '445710', `TVA collectée ${periode}`, c.collectee, 0);
    addEcriture(s, 'OD', date, ne, '445660', `TVA déductible ${periode}`, 0, c.deductible);
    if (c.a_payer > 0) addEcriture(s, 'OD', date, ne, '445000', `TVA à payer ${periode}`, 0, c.a_payer);
    if (c.credit > 0) addEcriture(s, 'OD', date, ne, '445000', `Crédit TVA ${periode}`, c.credit, 0);
    return null;
  }
  function calcTcl(s, periode, taux) {
    const ca = r3(s.factures_vente.filter(f => f.date_facture.startsWith(periode))
      .reduce((a, f) => a + f.ttc, 0));
    return { periode, ca_ttc: ca, tcl_a_payer: r3(ca * num(taux, 0.2) / 100) };
  }
  function saveTcl(s, periode, taux, replace) {
    const exists = s.declarations_tcl.some(d => d.periode === periode);
    if (exists && !replace) return 'EXISTS';
    if (exists) s.declarations_tcl = s.declarations_tcl.filter(d => d.periode !== periode);
    const c = calcTcl(s, periode, taux);
    s.declarations_tcl.push({ periode, ca_ttc: c.ca_ttc, tcl_a_payer: c.tcl_a_payer,
      date_limite: periode + '-28', statut: 'Déclarée', date_paiement: '', numero_piece: '' });
    return null;
  }
  function delTcl(s, periode) {
    s.declarations_tcl = s.declarations_tcl.filter(d => d.periode !== periode);
  }
  function saveIs(s, d) {
    const res = num(d.resultat_comptable), red = num(d.redressement);
    const pex = num(d.produits_extras), chn = num(d.charges_non_deductibles);
    const taux = num(d.taux_applique, 25);
    const benef = r3(res + red + pex + chn);
    s.declarations_is.push({ periode: d.periode || '', exercice: d.exercice || '',
      resultat_comptable: res, redressement: red, produits_extras: pex,
      charges_non_deductibles: chn, benefit_imposable: benef, taux_applique: taux,
      impot_net: r3(Math.max(benef, 0) * taux / 100), statut: d.statut || 'déclarée' });
  }
  function saveDps(s, d) {
    s.declarations_dps.push({ periode: d.periode || '', fournisseur: d.fournisseur || '',
      montant_ttc: num(d.montant_ttc), montant_rs: num(d.montant_rs),
      date_paiement: d.date_paiement || '', statut: d.statut || 'Déclarée' });
  }
  function bilan(s) {
    const map = new Map();
    for (const e of s.ecritures) {
      const row = map.get(e.compte) || { compte: e.compte, libelle: libelleCompte(s, e.compte), debit: 0, credit: 0 };
      row.debit += e.debit; row.credit += e.credit;
      map.set(e.compte, row);
    }
    const rows = [...map.values()].sort((a, b) => a.compte.localeCompare(b.compte))
      .map(r => ({ ...r, debit: r3(r.debit), credit: r3(r.credit), solde: r3(r.debit - r.credit) }));
    const produits = r3(rows.filter(r => r.compte.startsWith('7')).reduce((a, r) => a + r.credit - r.debit, 0));
    const charges = r3(rows.filter(r => r.compte.startsWith('6')).reduce((a, r) => a + r.debit - r.credit, 0));
    const totalD = r3(rows.reduce((a, r) => a + r.debit, 0));
    const totalC = r3(rows.reduce((a, r) => a + r.credit, 0));
    return { rows, produits, charges, resultat: r3(produits - charges), totalD, totalC };
  }
  function serialize(s) { return JSON.stringify(s); }
  function deserialize(txt) {
    const obj = JSON.parse(txt);
    if (!obj || !Array.isArray(obj.plan_comptable) || !Array.isArray(obj.ecritures))
      throw new Error('Fichier de sauvegarde invalide');
    return Object.assign(createState(), obj);
  }
  const API = {
    PLAN, JOURNAUX, TVA_TAUX, RS_TAUX, r3, r2, num, today, addDays,
    createState, addEcriture, addMouvement, genNumero, libelleCompte,
    calculerIRPPETCNSS, saveSociete, addClient, addFournisseur, addBanque,
    addMouvementLibre, delMouvement, addDevis, transformDevis,
    calcFactureVente, addFactureVente, marquerPayeeVente, delFactureVente,
    addFactureAchat, marquerPayeeAchat, delFactureAchat,
    addImmo, delImmo, addSalarie, addBulletin, payerSalaire,
    addNoteFrais, rembourserNote, calcTva, saveTva, calcTcl, saveTcl, delTcl,
    saveIs, saveDps, bilan, serialize, deserialize
  };
  root.ComptaLogic = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
