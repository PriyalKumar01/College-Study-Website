/** Branch name normalizer — converts full degree/branch names to canonical short codes */

export const BRANCH_SHORT_CODES: { code: string; label: string }[] = [
  { code: 'CSE', label: 'Computer Science & Engineering (CSE)' },
  { code: 'IT', label: 'Information Technology (IT)' },
  { code: 'CSE-AIML', label: 'CSE - AI & Machine Learning (AIML)' },
  { code: 'ET', label: 'Electronics Technology (ET)' },
  { code: 'EE', label: 'Electrical Engineering (EE)' },
  { code: 'ME', label: 'Mechanical Engineering (ME)' },
  { code: 'CE', label: 'Civil Engineering (CE)' },
  { code: 'CHE', label: 'Chemical Engineering (CHE)' },
  { code: 'BE', label: 'Biochemical Engineering (BE)' },
  { code: 'LFT', label: 'Leather & Fashion Technology (LFT)' },
  { code: 'PT', label: 'Paint Technology (PT)' },
  { code: 'PL', label: 'Plastic Technology (PL)' },
  { code: 'FT', label: 'Food Technology (FT)' },
  { code: 'OT', label: 'Oil Technology (OT)' },
  { code: 'BT', label: 'Biotechnology (BT)' },
  { code: 'BS-MS', label: 'BS-MS Science & Mathematics' },
  { code: 'BBA', label: 'Bachelor of Business Administration (BBA)' },
  { code: 'B.Pharma', label: 'B.Pharma' },
  { code: 'MBA', label: 'Master of Business Admin (MBA)' },
];

export function normalizeBranchShortCode(branch?: string | null): string {
  if (!branch) return '';
  const trimmed = branch.trim();
  if (!trimmed) return '';

  const parenMatch = trimmed.match(/\(([A-Za-z.-]+)\)\s*$/);
  if (parenMatch) {
    const inner = parenMatch[1].trim().toUpperCase();
    const known = BRANCH_SHORT_CODES.find(b => b.code.toUpperCase() === inner);
    if (known) return known.code;
    return inner;
  }

  const upper = trimmed.toUpperCase().replace(/\s+/g, ' ');
  const exact = BRANCH_SHORT_CODES.find(b => b.code.toUpperCase() === upper);
  if (exact) return exact.code;

  const lower = trimmed.toLowerCase();
  if (lower.includes('mechanical')) return 'ME';
  if (lower.includes('computer science') && (lower.includes('aiml') || lower.includes('ai'))) return 'CSE-AIML';
  if (lower.includes('computer science')) return 'CSE';
  if (lower.includes('information technology')) return 'IT';
  if (lower.includes('electronics')) return 'ET';
  if (lower.includes('electrical')) return 'EE';
  if (lower.includes('civil')) return 'CE';
  if (lower.includes('biochemical')) return 'BE';
  if (lower.includes('chemical')) return 'CHE';
  if (lower.includes('leather')) return 'LFT';
  if (lower.includes('paint')) return 'PT';
  if (lower.includes('plastic')) return 'PL';
  if (lower.includes('food')) return 'FT';
  if (lower.includes('oil')) return 'OT';
  if (lower.includes('biotech')) return 'BT';
  if (lower.includes('bs-ms') || lower.includes('bsms')) return 'BS-MS';
  if (lower.includes('pharma')) return 'B.Pharma';
  if (lower.includes('mba') || lower.includes('master of business')) return 'MBA';
  if (
    lower === 'bba' ||
    lower.includes('bba') ||
    lower.includes('bachelor of business') ||
    lower.includes('business administration')
  ) {
    return 'BBA';
  }
  return trimmed;
}
