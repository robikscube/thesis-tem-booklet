export interface ThemePalette {
  bg: string;
  cutoutBg: string;
  ink: string;
  inkMuted: string;
  rule: string;
  ruleStrong: string;
  observed: string;
  prearrival: string;
  retained: string;
  inferred: string;
}

export function readThemePalette(el?: HTMLElement | null): ThemePalette {
  if (typeof window === 'undefined') {
    return {
      bg: 'rgb(10, 12, 15)',
      cutoutBg: 'rgb(0, 0, 0)',
      ink: 'rgb(232, 236, 240)',
      inkMuted: 'rgb(122, 130, 140)',
      rule: 'rgba(232, 236, 240, 0.12)',
      ruleStrong: 'rgba(232, 236, 240, 0.34)',
      observed: 'rgb(0, 245, 255)',
      prearrival: 'rgb(255, 46, 46)',
      retained: 'rgb(122, 130, 140)',
      inferred: 'rgba(232, 236, 240, 0.45)',
    };
  }
  const target = el ?? document.documentElement;
  const styles = getComputedStyle(target);
  const pick = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
  return {
    bg: pick('--bg', 'rgb(10, 12, 15)'),
    cutoutBg: pick('--cutout-bg', 'rgb(0, 0, 0)'),
    ink: pick('--ink', 'rgb(232, 236, 240)'),
    inkMuted: pick('--ink-muted', 'rgb(122, 130, 140)'),
    rule: pick('--rule', 'rgba(232, 236, 240, 0.12)'),
    ruleStrong: pick('--rule-strong', 'rgba(232, 236, 240, 0.34)'),
    observed: pick('--accent-observed', 'rgb(0, 245, 255)'),
    prearrival: pick('--accent-prearrival', 'rgb(255, 46, 46)'),
    retained: pick('--accent-retained', 'rgb(122, 130, 140)'),
    inferred: pick('--accent-inferred', 'rgba(232, 236, 240, 0.45)'),
  };
}

export function parseRgbTuple(cssColor: string): [number, number, number] {
  const c = cssColor.trim();
  if (c.startsWith('rgb')) {
    const nums = c.match(/[\d.]+/g);
    if (nums && nums.length >= 3) {
      return [Number(nums[0]), Number(nums[1]), Number(nums[2])];
    }
  }
  if (c.startsWith('#') && (c.length === 7 || c.length === 4)) {
    const raw = c.slice(1);
    const full = raw.length === 3 ? raw.split('').map((ch) => ch + ch).join('') : raw;
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
    ];
  }
  return [232, 236, 240];
}
