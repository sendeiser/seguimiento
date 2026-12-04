/**
 * Aislamiento por clase de Bazar Estudiantil (Skins, Powerups, Premios)
 * y Tienda Pokémon. Cada clase almacena su propia configuración bajo
 * `bazar_<classId>` y `pokemon_<classId>` en `pokemon_settings`.
 */

export function getBazarSettingId(classId) {
  return `bazar_${classId}`;
}

export function getPokemonSettingId(classId) {
  return `pokemon_${classId}`;
}

export function normalizeBazarSettings(rawSettings = null, classId = "") {
  const cp = rawSettings?.custom_prices || {};
  let prices = {};
  let disabled = {};

  if (cp && typeof cp === "object" && ("prices" in cp || "disabled" in cp)) {
    prices = { ...(cp.prices || {}) };
    disabled = { ...(cp.disabled || {}) };
  } else if (cp && typeof cp === "object") {
    prices = { ...cp };
  }

  return {
    id: classId ? getBazarSettingId(classId) : rawSettings?.id || "",
    store_enabled: rawSettings?.store_enabled !== false,
    prices,
    disabled,
  };
}

export function buildUpdatedBazarPayload(
  classId,
  currentSettings = null,
  { storeEnabled, priceUpdates = {}, disabledUpdates = {} } = {}
) {
  const norm = normalizeBazarSettings(currentSettings, classId);
  const nextPrices = { ...norm.prices };

  Object.entries(priceUpdates || {}).forEach(([rewardId, val]) => {
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0) {
      nextPrices[rewardId] = Math.round(num);
    }
  });

  const nextDisabled = { ...norm.disabled };
  Object.entries(disabledUpdates || {}).forEach(([rewardId, isDisabled]) => {
    if (isDisabled) {
      nextDisabled[rewardId] = true;
    } else {
      delete nextDisabled[rewardId];
    }
  });

  return {
    id: getBazarSettingId(classId),
    store_enabled: storeEnabled !== undefined ? Boolean(storeEnabled) : norm.store_enabled,
    custom_prices: {
      prices: nextPrices,
      disabled: nextDisabled,
    },
    updated_at: new Date().toISOString(),
  };
}

/**
 * Resuelve el catálogo completo y exclusivo de una clase combinando:
 * - Premios/pases/ítems creados dentro de `classId` (`r.class_id === classId`)
 * - Plantillas base de skins y powerups (`!r.class_id`) con los precios y estado
 *   activo/oculto propios de `classId` (`bazar_<classId>`).
 */
export function resolveClassBazarCatalog(rawRewards = [], classId, bazarSettings = null) {
  const norm = normalizeBazarSettings(bazarSettings, classId);

  // Filtrar estrictamente a ítems de esta clase o plantillas base sin class_id
  const scopedRewards = (rawRewards || []).filter(
    (r) => r && (r.class_id === classId || !r.class_id)
  );

  const effectiveRewardById = {};
  const allSkins = [];
  const allPowerups = [];
  const classItems = [];

  scopedRewards.forEach((r) => {
    const overridePrice = norm.prices[r.id];
    const effectiveCost =
      overridePrice !== undefined && Number.isFinite(Number(overridePrice))
        ? Number(overridePrice)
        : Number(r.cost_coins || 0);
    const enabledInClass = !norm.disabled[r.id];

    const resolved = {
      ...r,
      base_cost_coins: Number(r.cost_coins || 0),
      cost_coins: effectiveCost,
      enabled_in_class: enabledInClass,
    };

    effectiveRewardById[r.id] = resolved;

    if (r.category === "cosmetic") {
      allSkins.push(resolved);
    } else if (r.category === "powerup") {
      allPowerups.push(resolved);
    } else if (r.class_id === classId) {
      classItems.push(resolved);
    }
  });

  const activeSkins = norm.store_enabled ? allSkins.filter((s) => s.enabled_in_class) : [];
  const activePowerups = norm.store_enabled ? allPowerups.filter((p) => p.enabled_in_class) : [];

  return {
    storeEnabled: norm.store_enabled,
    allSkins,
    activeSkins,
    allPowerups,
    activePowerups,
    classItems,
    effectiveRewardById,
    normalizedSettings: norm,
  };
}

/**
 * Filtra compras de una inscripción específica (`classStudentId`) para evitar fugas entre clases.
 */
export function filterPurchasesForEnrollment(
  purchases = [],
  classStudentId = null,
  classId = null,
  effectiveRewardById = {}
) {
  return (purchases || []).filter((p) => {
    if (!p) return false;
    if (classStudentId && p.class_student_id) {
      return p.class_student_id === classStudentId;
    }
    if (classStudentId && !p.class_student_id) {
      // Compatibilidad con compras históricas sin class_student_id: solo si el premio pertenece a esta clase
      const rw = effectiveRewardById[p.reward_id] || p.rewards;
      return Boolean(classId && rw?.class_id === classId);
    }
    return true;
  });
}

/**
 * Calcula las monedas gastadas únicamente dentro de la clase correspondiente a `classStudentId`,
 * respetando los precios configurados en esa clase.
 */
export function calculateClassSpentCoins(
  purchases = [],
  pokemonList = [],
  effectiveRewardById = {},
  classStudentId = null,
  classId = null
) {
  const scopedPurchases = filterPurchasesForEnrollment(
    purchases,
    classStudentId,
    classId,
    effectiveRewardById
  );

  const spentOnRewards = scopedPurchases
    .filter((p) => p.status !== "cancelled")
    .reduce((sum, p) => {
      const resolvedReward = effectiveRewardById[p.reward_id];
      const cost =
        resolvedReward?.cost_coins ??
        p.rewards?.cost_coins ??
        p.cost_coins ??
        0;
      return sum + Number(cost || 0);
    }, 0);

  const scopedPokemon = (pokemonList || []).filter((pk) => {
    if (!pk) return false;
    if (classStudentId && pk.class_student_id) {
      return pk.class_student_id === classStudentId;
    }
    return !classStudentId || !("class_student_id" in pk);
  });

  const spentOnPokemon = scopedPokemon.reduce(
    (sum, pk) => sum + Number(pk.cost_coins || 0),
    0
  );

  return {
    spentOnRewards,
    spentOnPokemon,
    totalSpentCoins: spentOnRewards + spentOnPokemon,
    scopedPurchases,
    scopedPokemon,
  };
}

/**
 * Lee la configuración del Bazar de una clase (`bazar_<classId>`).
 */
export async function fetchClassBazarSettings(supabase, classId) {
  if (!supabase || !classId) return normalizeBazarSettings(null, classId);
  const { data } = await supabase
    .from("pokemon_settings")
    .select("*")
    .eq("id", getBazarSettingId(classId))
    .maybeSingle();

  return data || {
    id: getBazarSettingId(classId),
    store_enabled: true,
    custom_prices: { prices: {}, disabled: {} },
  };
}

/**
 * Guarda cambios de precios, visibilidad de skins o habilitación del Bazar para una sola clase.
 */
export async function saveClassBazarSettings(supabase, classId, currentSettings, updates) {
  const payload = buildUpdatedBazarPayload(classId, currentSettings, updates);
  const { error } = await supabase
    .from("pokemon_settings")
    .upsert(payload, { onConflict: "id" });

  return { payload, error };
}

/**
 * Lee la configuración de la Tienda Pokémon exclusiva de una clase (`pokemon_<classId>`).
 * Si la clase aún no tiene fila propia, toma una copia inicial sin modificar otras clases.
 */
export async function fetchClassPokemonSettings(supabase, classId) {
  if (!supabase || !classId) {
    return { store_enabled: true, custom_prices: {} };
  }

  const classSettingId = getPokemonSettingId(classId);
  const { data: rows } = await supabase
    .from("pokemon_settings")
    .select("*")
    .in("id", [classSettingId, "global"]);

  const classRow = (rows || []).find((r) => r.id === classSettingId);
  if (classRow) {
    return {
      id: classSettingId,
      store_enabled: classRow.store_enabled !== false,
      custom_prices: { ...(classRow.custom_prices || {}) },
    };
  }

  const fallbackRow = (rows || []).find((r) => r.id === "global");
  return {
    id: classSettingId,
    store_enabled: fallbackRow ? fallbackRow.store_enabled !== false : true,
    custom_prices: { ...(fallbackRow?.custom_prices || {}) },
  };
}

/**
 * Guarda la configuración de la Tienda Pokémon exclusivamente para `classId`.
 */
export async function saveClassPokemonSettings(
  supabase,
  classId,
  { storeEnabled = true, customPrices = {} } = {}
) {
  const payload = {
    id: getPokemonSettingId(classId),
    store_enabled: Boolean(storeEnabled),
    custom_prices: customPrices || {},
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("pokemon_settings")
    .upsert(payload, { onConflict: "id" });

  return { payload, error };
}

/**
 * Inicializa configuraciones limpias e independientes al crear una nueva clase.
 */
export async function initializeNewClassStores(supabase, classId) {
  if (!supabase || !classId) return;
  const now = new Date().toISOString();
  await supabase.from("pokemon_settings").upsert(
    [
      {
        id: getBazarSettingId(classId),
        store_enabled: true,
        custom_prices: { prices: {}, disabled: {} },
        updated_at: now,
      },
      {
        id: getPokemonSettingId(classId),
        store_enabled: true,
        custom_prices: {},
        updated_at: now,
      },
    ],
    { onConflict: "id" }
  );
}
