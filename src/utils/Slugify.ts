export function slugify(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 24);
  return slug.length > 0 ? slug : 'character';
}
