import test from "node:test";
import assert from "node:assert/strict";
import {
  getBazarSettingId,
  getPokemonSettingId,
  resolveClassBazarCatalog,
  calculateClassSpentCoins,
  buildUpdatedBazarPayload,
} from "../src/lib/classStoreSettings.js";

const SAMPLE_REWARDS = [
  // Base global templates (class_id = null)
  { id: "skin-fire", class_id: null, name: "Llama Infernal", category: "cosmetic", cost_coins: 500 },
  { id: "skin-ice", class_id: null, name: "Hielo Ártico", category: "cosmetic", cost_coins: 600 },
  { id: "pow-avatar", class_id: null, name: "Foto Personalizada", category: "powerup", cost_coins: 1000, metadata: { type: "custom_avatar" } },
  // Class A rewards
  { id: "item-a1", class_id: "class-A", name: "+1 Punto Matemática", category: "item", cost_coins: 2000 },
  { id: "pass-a1", class_id: "class-A", name: "Pase Sudoku", category: "game_pass", cost_coins: 300 },
  // Class B rewards
  { id: "item-b1", class_id: "class-B", name: "Elegir Música Historia", category: "item", cost_coins: 800 },
];

test("getBazarSettingId and getPokemonSettingId generate unique IDs per class", () => {
  assert.equal(getBazarSettingId("class-A"), "bazar_class-A");
  assert.equal(getBazarSettingId("class-B"), "bazar_class-B");
  assert.notEqual(getBazarSettingId("class-A"), getBazarSettingId("class-B"));

  assert.equal(getPokemonSettingId("class-A"), "pokemon_class-A");
  assert.equal(getPokemonSettingId("class-B"), "pokemon_class-B");
});

test("resolveClassBazarCatalog isolates items, skin prices and enabled skins between Class A and Class B", () => {
  const bazarA = {
    id: "bazar_class-A",
    store_enabled: true,
    custom_prices: {
      prices: { "skin-fire": 250 },
      disabled: { "skin-ice": true },
    },
  };
  const bazarB = {
    id: "bazar_class-B",
    store_enabled: true,
    custom_prices: {
      prices: { "skin-fire": 950, "skin-ice": 1200 },
      disabled: {},
    },
  };

  const catA = resolveClassBazarCatalog(SAMPLE_REWARDS, "class-A", bazarA);
  const catB = resolveClassBazarCatalog(SAMPLE_REWARDS, "class-B", bazarB);

  // Class items isolated
  assert.deepEqual(catA.classItems.map((r) => r.id), ["item-a1", "pass-a1"]);
  assert.deepEqual(catB.classItems.map((r) => r.id), ["item-b1"]);

  // Class A has skin-fire at 250 and skin-ice hidden from students
  assert.equal(catA.activeSkins.length, 1);
  assert.equal(catA.activeSkins[0].id, "skin-fire");
  assert.equal(catA.activeSkins[0].cost_coins, 250);
  // Teacher view in Class A still sees both skins to toggle/re-enable them
  assert.equal(catA.allSkins.length, 2);
  assert.equal(catA.allSkins.find((s) => s.id === "skin-ice").enabled_in_class, false);

  // Class B has BOTH skins active at 950 and 1200
  assert.equal(catB.activeSkins.length, 2);
  assert.equal(catB.activeSkins.find((s) => s.id === "skin-fire").cost_coins, 950);
  assert.equal(catB.activeSkins.find((s) => s.id === "skin-ice").cost_coins, 1200);
});

test("resolveClassBazarCatalog hides cosmetics and powerups when store_enabled is false for that class", () => {
  const disabledBazar = {
    id: "bazar_class-A",
    store_enabled: false,
    custom_prices: { prices: {}, disabled: {} },
  };
  const catA = resolveClassBazarCatalog(SAMPLE_REWARDS, "class-A", disabledBazar);
  assert.equal(catA.storeEnabled, false);
  assert.equal(catA.activeSkins.length, 0);
  assert.equal(catA.activePowerups.length, 0);
});

test("calculateClassSpentCoins isolates purchases and pokemon per class_student_id and uses class prices", () => {
  const bazarA = buildUpdatedBazarPayload("class-A", null, {
    storeEnabled: true,
    priceUpdates: { "skin-fire": 250 },
  });
  const catA = resolveClassBazarCatalog(SAMPLE_REWARDS, "class-A", bazarA);

  const mixedPurchases = [
    // Class A enrollment purchase
    { id: "p1", class_student_id: "cs-A", reward_id: "skin-fire", status: "equipped" },
    { id: "p2", class_student_id: "cs-A", reward_id: "pass-a1", status: "delivered" },
    // Cancelled purchase in Class A (ignored)
    { id: "p3", class_student_id: "cs-A", reward_id: "item-a1", status: "cancelled" },
    // Another class enrollment purchase for the SAME student user (must NOT deduct from Class A!)
    { id: "p4", class_student_id: "cs-B", reward_id: "item-b1", status: "pending", cost_coins: 800 },
  ];

  const mixedPokemon = [
    { id: "pk1", class_student_id: "cs-A", pokemon_id: 25, cost_coins: 400 },
    { id: "pk2", class_student_id: "cs-B", pokemon_id: 150, cost_coins: 4500 },
  ];

  const spentA = calculateClassSpentCoins(
    mixedPurchases,
    mixedPokemon,
    catA.effectiveRewardById,
    "cs-A"
  );

  // skin-fire (250 in Class A) + pass-a1 (300) = 550; pk1 (400) -> total 950
  assert.equal(spentA.spentOnRewards, 550);
  assert.equal(spentA.spentOnPokemon, 400);
  assert.equal(spentA.totalSpentCoins, 950);
});
