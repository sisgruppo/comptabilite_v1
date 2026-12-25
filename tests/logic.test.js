const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../logic.js');

function base() {
  const s = L.createState();
  assert.equal(s.plan_comptable.length, 37);
  assert.equal(s.journaux.length, 7);
  assert.equal(L.saveSociete(s, { nom: 'SARL TechPro Services', matricule_fiscal: '1234567A / 045',
    capital: '50000', ville: 'Tunis', date_creation: '2024-03-15',
    exercice_debut: '2026-01-01', exercice_fin: '2026-12-31' }), null);
  assert.equal(L.addClient(s, { code: 'CLI-001', nom: 'Société Atlas Distribution' }), null);
  assert.equal(L.addClient(s, { code: 'CLI-002', nom: 'Hôtel Carthage Palace' }), null);
  assert.equal(L.addFournisseur(s, { code: 'FOU-001', nom: 'Tunisie Télécom' }), null);
  assert.equal(L.addFournisseur(s, { code: 'FOU-002', nom: 'Binary Store SARL' }), null);
  assert.equal(L.addBanque(s, { nom: 'Compte Courant BIAT', iban: 'TN59 1000 1234 5678 9012 34',
    bic: 'BIATTNTT', banque: 'BIAT', solde: '50000' }), null);
  return s;
}

function vente(s, client_id, date, objet, ht, rs) {
  const err = L.addFactureVente(s, { client_id, date, objet, compte_produit: '706000',
    lignes: [{ designation: objet, qte: 1, pu: ht, tva_taux: 19 }],
    remise: 0, timbre: false, rs_applique: !!rs, rs_taux: rs || 0 });
  assert.equal(err, null);
}
function achat(s, fournisseur_id, date, objet, ht) {
  assert.equal(L.addFactureAchat(s, { fournisseur_id, date, objet, compte_charge: '606000',
    ht, tva_taux: 19, rs_taux: 0 }), null);
}

test('Calcul IRPP / CNSS tunisien (brut 7000)', () => {
  const c = L.calculerIRPPETCNSS(7000);
  assert.equal(c.cnss_salariale, 642.6);
  assert.equal(c.csg, 23.8);
  assert.equal(c.irpp, 35.95);
  assert.equal(c.net_a_payer, 6297.65);
});

test('Parcours complet 2026 : factures, paie, immo, notes, TVA, TCL, IS', () => {
  const s = base(), D = '2026-12-24';
  assert.equal(L.addDevis(s, { client_id: 1, date: '2026-03-01', objet: 'Refonte du site web',
    ht: 2500, tva_taux: 19 }), null);
  assert.equal(L.transformDevis(s, 1, D), null);
  vente(s, 1, '2026-01-05', 'Audit système informatique', 8000, 0);
  vente(s, 2, '2026-02-10', 'Formation informatique du personnel', 1000, 3);
  vente(s, 1, '2026-03-18', 'assistance sur site web', 1500, 3);
  vente(s, 2, '2026-06-12', 'assistance systeme de serveur', 2500, 3);
  assert.equal(s.factures_vente.length, 5);
  for (const f of s.factures_vente) assert.equal(L.marquerPayeeVente(s, f.id, D), null);
  achat(s, 1, '2026-01-08', 'Abonnement fibre', 1200);
  achat(s, 2, '2026-03-05', 'achat clavier et souris', 900);
  achat(s, 1, '2026-06-20', 'abonnement', 1200);
  for (const f of s.factures_achat) assert.equal(L.marquerPayeeAchat(s, f.id, D), null);
  assert.equal(L.addImmo(s, { libelle: 'Serveur Dell PowerEdge R450', date_acquisition: '2026-03-15',
    valeur: 6000, duree: 5, compte: '240000' }), null);
  assert.equal(s.immobilisations[0].amortissement_annuel, 1200);
  assert.equal(L.addSalarie(s, { matricule: 'SAL-001', nom: 'Ben Salem', prenom: 'Amira',
    salaire_brut: 7000, type_contrat: 'CDI' }), null);
  assert.equal(L.addBulletin(s, { salaried_id: 1, mois: '01', annee: '2026',
    salaire_brut: 7000, taux_salarial: 9.18, taux_patronal: 16.57 }), null);
  L.payerSalaire(s, 1, '2026-01-28');
  assert.equal(L.addNoteFrais(s, { employe: 'Ben Salem Amira', date: '2026-03-10',
    categorie: 'fournitures', libelle: 'Achat fournitures informatiques (claviers, câbles)',
    montant_ht: 300, tva: 57 }), null);
  L.rembourserNote(s, 1, D);
  assert.equal(s.ecritures.length, 55);
  assert.equal(s.comptes_bancaires[0].solde, 52041.85);
  const tvaAtt = { '2026-01': [1520, 228, 1292], '2026-02': [190, 0, 190],
    '2026-03': [285, 228, 57], '2026-06': [475, 228, 247], '2026-12': [475, 0, 475] };
  for (const [per, [coll, ded, due]] of Object.entries(tvaAtt)) {
    assert.equal(L.saveTva(s, per, false), null);
    const d = s.declarations_tva.find(x => x.periode === per);
    assert.deepEqual([d.tva_collectee, d.tva_deductible, d.tva_a_payer], [coll, ded, due]);
  }
  assert.equal(L.saveTva(s, '2026-01', false), 'EXISTS');
  assert.equal(s.declarations_tva.length, 5);
  const sold = c => {
    const e = s.ecritures.filter(x => x.compte === c);
    return [L.r3(e.reduce((a, x) => a + x.debit, 0)), L.r3(e.reduce((a, x) => a + x.credit, 0))];
  };
  assert.deepEqual(sold('445710'), [2945, 2945]);
  assert.deepEqual(sold('445660'), [684, 684]);
  assert.deepEqual(sold('445000'), [0, 2261]);
  assert.deepEqual(sold('425600'), [178.5, 0]);
  assert.deepEqual(sold('411000'), [18445, 18445]);
  assert.deepEqual(sold('401000'), [3927, 3927]);
  assert.deepEqual(sold('421000'), [6297.65, 6297.65]);
  for (const [per, tcl] of Object.entries({ '2026-01': 19.04, '2026-02': 2.38,
    '2026-03': 3.57, '2026-06': 5.95, '2026-12': 5.95 })) {
    assert.equal(L.saveTcl(s, per, 0.2, false), null);
    assert.equal(s.declarations_tcl.find(x => x.periode === per).tcl_a_payer, tcl);
  }
  const b = L.bilan(s);
  assert.equal(b.produits, 15500);
  assert.equal(b.charges, 11759.9);
  assert.equal(b.resultat, 3740.1);
  assert.equal(b.totalD, b.totalC);
  L.saveIs(s, { periode: '2026-12', exercice: '2026', resultat_comptable: 3740.1,
    taux_applique: 25, statut: 'déclarée' });
  assert.equal(s.declarations_is[0].impot_net, 935.025);
  const paiements = [
    ['2026-02-20', 1292, 19.04], ['2026-03-20', 190, 2.38],
    ['2026-04-20', 57, 3.57], ['2026-07-20', 247, 5.95], ['2027-01-20', 475, 5.95]];
  for (const [date, tv, tc] of paiements) {
    assert.equal(L.addMouvementLibre(s, { date, libelle: 'Paiement TVA ' + date,
      debit: tv, compte_contrepartie: '445000 - TVA à payer' }), null);
    assert.equal(L.addMouvementLibre(s, { date, libelle: 'Paiement TCL ' + date,
      debit: tc, compte_contrepartie: '678000 - Autres impôts et taxes (TCL)' }), null);
  }
  assert.equal(s.comptes_bancaires[0].solde, 49743.96);
  assert.deepEqual(sold('445000'), [2261, 2261]);
  assert.equal(s.mouvements_bancaires.length, 20);
  assert.equal(s.ecritures.length, 90);
  assert.equal(L.bilan(s).totalD, 70801.44);
  const restored = L.deserialize(L.serialize(s));
  assert.equal(restored.ecritures.length, 90);
  assert.equal(restored.comptes_bancaires[0].solde, 49743.96);
});

test('Suppressions propres : facture, immobilisation, mouvement', () => {
  const s = base();
  vente(s, 1, '2026-01-05', 'Audit', 8000, 3);
  L.marquerPayeeVente(s, 1, '2026-12-24');
  assert.equal(s.comptes_bancaires[0].solde, 59234.4);
  L.delFactureVente(s, 1);
  assert.equal(s.comptes_bancaires[0].solde, 50000);
  assert.equal(s.mouvements_bancaires.length, 0);
  assert.equal(s.ecritures.length, 0);
  L.addImmo(s, { libelle: 'Serveur', date_acquisition: '2026-03-15', valeur: 6000, duree: 5 });
  assert.equal(s.comptes_bancaires[0].solde, 44000);
  L.delImmo(s, 1);
  assert.equal(s.comptes_bancaires[0].solde, 50000);
  assert.equal(s.ecritures.length, 0);
  assert.equal(s.mouvements_bancaires.length, 0);
});
