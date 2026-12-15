/**
 * Memformat angka nominal Rupiah tanpa memunculkan nilai fiktif.
 */
export function formatRupiah(amount) {
  const num = Number(amount);
  if (Number.isNaN(num)) return 'Rp 0';
  return `Rp ${num.toLocaleString('id-ID')}`;
}

/**
 * Mengubah enum access_type API menjadi label ramah pelanggan untuk tampilan UI saja.
 */
export function formatAccessTypeLabel(accessType) {
  const normalized = String(accessType || '').trim().toUpperCase();
  if (normalized === 'INVITE') return 'Undangan Akun';
  if (normalized === 'SHARED_LOGIN') return 'Akun Bersama';
  return '';
}

/**
 * Menormalkan payload produk dari backend (ProductResource bersarang maupun ringkas)
 * tanpa mengubah kontrak API atau membuat harga/availability fiktif.
 */
export function normalizeProductSummary(product = {}) {
  const rawPlans = Array.isArray(product?.plans) ? product.plans : [];
  const activePlans = rawPlans.filter((plan) => plan && plan.is_active !== false);

  const sortedByPrice = [...activePlans].sort(
    (a, b) => Number(a?.price_per_slot ?? 0) - Number(b?.price_per_slot ?? 0)
  );
  const cheapestPlan = sortedByPrice[0] || null;

  const accessTypesFromPlans = Array.from(
    new Set(
      activePlans
        .map((plan) => String(plan?.access_type || '').trim().toUpperCase())
        .filter(Boolean)
    )
  );

  const fallbackAccessType = product?.access_type
    ? String(product.access_type).trim().toUpperCase()
    : '';
  const accessTypes =
    accessTypesFromPlans.length > 0
      ? accessTypesFromPlans
      : fallbackAccessType
      ? [fallbackAccessType]
      : [];

  const categoryName =
    (typeof product?.category === 'string' ? product.category : product?.category?.name) ||
    product?.category_name ||
    'Langganan Digital';

  const hasActivePlans = activePlans.length > 0;
  const rawStartingPrice = hasActivePlans ? cheapestPlan?.price_per_slot : null;
  const parsedPrice =
    rawStartingPrice !== undefined && rawStartingPrice !== null && rawStartingPrice !== ''
      ? Number(rawStartingPrice)
      : null;
  const startingPrice =
    parsedPrice !== null && !Number.isNaN(parsedPrice) && parsedPrice > 0
      ? parsedPrice
      : null;

  const durationDays =
    hasActivePlans && startingPrice !== null
      ? Number(cheapestPlan?.duration_days ?? 30)
      : null;

  const openGroupsCount = activePlans.reduce((acc, plan) => {
    const groups = Array.isArray(plan?.groups) ? plan.groups : [];
    return acc + groups.filter((g) => String(g?.status || '').toUpperCase() === 'OPEN').length;
  }, 0);

  const primaryAccessType = hasActivePlans ? accessTypes[0] || null : null;

  return {
    id: product?.id ?? null,
    slug: product?.slug ?? '',
    name: product?.name || 'Produk Langganan',
    shortDescription: product?.short_description || '',
    thumbnailUrl: product?.thumbnail_url || null,
    categoryName,
    accessTypes,
    primaryAccessType,
    primaryAccessLabel: formatAccessTypeLabel(primaryAccessType) || null,
    hasActivePlans,
    activePlansCount: activePlans.length,
    startingPrice,
    durationDays,
    openGroupsCount,
  };
}
