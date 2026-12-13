'use strict';
// Coaches cost more, so that they are something to save up for. Nothing is written into the save, whoever has a coach keeps him.
// The hub reads its table for the shop, the price of an upgrade (the difference) and the purchase.
const PREISE = { reid: 15000, okafor: 45000, lindqvist: 100000, moreau: 200000, sato: 400000, vance: 750000 };

function aktivieren({ engine }) {
  const tabelle = engine && engine.COACHES;
  if (!tabelle || !Object.keys(PREISE).every((id) => tabelle[id] && tabelle[id].price > 0)) throw new Error('engine.COACHES is different in this hub version');
  for (const [id, preis] of Object.entries(PREISE)) tabelle[id].price = preis;
}

module.exports = { aktivieren, PREISE };
