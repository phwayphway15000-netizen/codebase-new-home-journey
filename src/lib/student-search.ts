/** Admin student search: name, email or phone. Phone matching ignores spaces, dashes and a leading +95 / 0. */
const digits = (v: string) => v.replace(/[^0-9]/g, '');
const local = (v: string) => digits(v).replace(/^(95|0)/, '');
export function studentMatches(student: { email: string; display_name: string; phone?: string | null }, query: string): boolean {
  const q = query.trim().toLowerCase(); if (!q) return true;
  if (`${student.email} ${student.display_name}`.toLowerCase().includes(q)) return true;
  const want = local(q); const have = local(student.phone ?? '');
  return /^[+0-9\s().-]+$/.test(q) && want.length >= 3 && have.includes(want);
}
