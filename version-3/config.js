// Tout ce que le restaurant doit pouvoir changer sans toucher au reste du site.
window.PANOZZO = {
  // Tant que "demo" vaut true, le site rappelle que rien n'est envoyé au restaurant.
  demo: true,

  // Coordonnées : laisser vide affiche "à compléter" en bas de page.
  adresse: '',
  telephone: '',
  horaires: '',
  // Numéro WhatsApp au format international sans "+", ex. 33612345678.
  // S'il est rempli, la réservation s'envoie au restaurant par WhatsApp.
  whatsapp: '',

  // Les plats de la scène. Prix en euros : estimations d'après des cartes nantaises
  // relevées en décembre 2026, à remplacer par ceux du restaurant.
  produits: [
    { id: 'margherita', nom: 'Margherita', prix: 11.5, texte: 'Tomate, mozzarella fondue, basilic frais.', rond: true, haut: .27, taille: .98 },
    { id: 'reine', nom: 'Reine', prix: 13.5, texte: 'Jambon, champignons, mozzarella, basilic.', rond: true, haut: .27, taille: .98 },
    { id: 'specialite', nom: 'Spécialité maison', prix: 14, texte: 'Repliée, gratinée, deux olives pour les yeux.', haut: .42, taille: 1.1 },
    { id: 'panozzo', nom: 'Le Panozzo', prix: 12.9, texte: 'Jambon, roquette, tomate, fromage frais, crème balsamique.', haut: .4, taille: 1.1, phare: true }
  ],

  // Réservation. Jours fermés : 0 = dimanche, 1 = lundi, etc.
  joursFermes: [],
  services: {
    Midi: ['12:00', '12:30', '13:00', '13:30'],
    Soir: ['19:00', '19:30', '20:00', '20:30', '21:00', '21:30']
  },
  joursAffiches: 14,

  // Gains : exemples à valider avec le restaurant. Un gain par niveau.
  gains: {
    attrape: ['Un supplément offert', 'Un café offert', 'Une boisson offerte'],
    commande: ['Un supplément offert', 'Un café offert', 'Un dessert offert'],
    four: ['Un supplément offert', 'Une boisson offerte', 'Un dessert offert'],
    pizzaEntiere: 'Une pizza offerte'
  },
  validiteJours: 30
};
