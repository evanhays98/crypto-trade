function normalizePath(input: string): string {
  return input.replace(/\\/g, '/').replace(/^\/+/g, '').replace(/\/+/g, '/');
}

function splitSegments(p: string): string[] {
  const n = normalizePath(p);
  return n === '' ? [] : n.split('/');
}

function segmentMatch(seg: string, pattern: string): boolean {
  const reStr = '^' + pattern
    .replace(/[-/\\^$+?.()|[\]{}]/g, '\\$&')
    .replace(/\*/g, '[^/]*') + '$';
  return new RegExp(reStr).test(seg);
}

function matchFromIndex(pathSegs: string[], patSegs: string[], pi = 0, pj = 0): boolean {
  while (pj < patSegs.length) {
    const pat = patSegs[pj];
    if (pat === '**') {
      if (pj === patSegs.length - 1) return true;
      for (let skip = 0; pi + skip <= pathSegs.length; skip++) {
        if (matchFromIndex(pathSegs, patSegs, pi + skip, pj + 1)) return true;
      }
      return false;
    }
    if (pi >= pathSegs.length) return false;
    if (!segmentMatch(pathSegs[pi], pat)) return false;
    pi++; pj++;
  }
  return pi === pathSegs.length;
}

export function globMatch(path: string, pattern: string, isDir?: boolean): boolean {
  const rawPat = pattern.trim();
  if (!rawPat || rawPat.startsWith('#')) return false;

  const dirOnly = rawPat.endsWith('/');
  const pat = dirOnly ? rawPat.slice(0, -1) : rawPat;

  const anchored = pat.startsWith('/');
  const patClean = anchored ? pat.slice(1) : pat;

  const pathNorm = normalizePath(path);
  const pathSegs = splitSegments(pathNorm);

  const hasSlash = patClean.includes('/');
  const patForSegs = hasSlash ? patClean : `**/${patClean}`;

  const patSegs = splitSegments(patForSegs).map(s => s === '**' ? '**' : s);

  if (anchored) {
    const anchoredSegs = splitSegments(patClean);
    const ok = matchFromIndex(pathSegs, anchoredSegs, 0, 0);
    if (!ok) return false;
  } else {
    const ok = matchFromIndex(pathSegs, patSegs, 0, 0);
    if (!ok) return false;
  }

  if (dirOnly) {
    const inferredDir = isDir ?? pathNorm.endsWith('/') ?? false;
    return inferredDir || pathNorm === '';
  }

  return true;
}

export function isIgnored(path: string, patterns: string[], isDir?: boolean): boolean {
  let ignored: boolean | null = null;
  for (const raw of patterns) {
    const rule = raw.trim();
    if (!rule || rule.startsWith('#')) continue;

    const neg = rule.startsWith('!');
    const pat = neg ? rule.slice(1) : rule;

    if (!pat) continue;

    const dirOnly = pat.endsWith('/');

    const matched = globMatch(path, pat, isDir ?? undefined);
    if (matched) {
      ignored = !neg;
      if (dirOnly) {
        const isDirectory = isDir ?? path.replace(/\\/g, '/').endsWith('/');
        if (!isDirectory) continue;
      }
    }
  }
  return !!ignored;
}
