export const makeSlug = (s = '') =>
  s.toString().trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 100);
export async function uniqueSlug(Model, base, excludeId) {
  let slug = base || 'post-' + Date.now().toString(36);
  const clash = (s) => Model.exists({ slug: s, ...(excludeId ? { _id: { $ne: excludeId } } : {}) });
  while (await clash(slug)) slug = `${base || 'post'}-${Math.random().toString(36).slice(2, 6)}`;
  return slug;
}
