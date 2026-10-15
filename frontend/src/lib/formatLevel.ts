export function formatCourseLevel(level?: string | null): string {
  if (!level) return 'Pemula';
  const l = level.toLowerCase();
  if (l === 'beginner' || l === 'pemula') return 'Pemula';
  if (l === 'intermediate' || l === 'menengah') return 'Menengah';
  if (l === 'advanced' || l === 'mahir') return 'Mahir';
  return level.charAt(0).toUpperCase() + level.slice(1);
}
