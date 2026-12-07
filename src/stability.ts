export interface HourlyStability {
  belowPct: number; // % de horas por debajo del umbral
  maxStreakHours: number; // racha más larga bajo el umbral
  hourlyCv: number; // desviación típica / media, sobre todas las horas
  batteryKwhPerKw: number; // batería mínima teórica por kW instalado
  batteryHours: number; // lo mismo, en horas de la carga media
}

export function hourlyStability(
  solar: number[],
  wind: number[],
  monthKey: number[],
  solarShare: number, // 0 a 100
  threshold = 0.1,
): HourlyStability {
  const n = solar.length;
  if (n === 0) {
  return { belowPct: 0, maxStreakHours: 0, hourlyCv: 0, batteryKwhPerKw: 0, batteryHours: 0 };
}
  const share = solarShare / 100;

  const mix = new Array<number>(n);
  let total = 0;
  for (let i = 0; i < n; i++) {
    mix[i] = share * solar[i] + (1 - share) * wind[i];
    total += mix[i];
  }
  const mean = total / n;

  // Dispersión horaria
  let sq = 0;
  for (const v of mix) sq += (v - mean) ** 2;
  const hourlyCv = mean > 0 ? Math.sqrt(sq / n) / mean : Infinity;

  // Horas críticas y racha máxima
  let below = 0;
  let streak = 0;
  let maxStreak = 0;
  for (const v of mix) {
    if (v < threshold) {
      below++;
      streak++;
      if (streak > maxStreak) maxStreak = streak;
    } else {
      streak = 0;
    }
  }

  // Batería: carga constante igual a la media de cada mes calendario.
  // Se busca el mayor "descenso desde el máximo" del balance acumulado.
  const monthAcc = new Map<number, { sum: number; n: number }>();
  for (let i = 0; i < n; i++) {
    const acc = monthAcc.get(monthKey[i]) ?? { sum: 0, n: 0 };
    acc.sum += mix[i];
    acc.n += 1;
    monthAcc.set(monthKey[i], acc);
  }

  let balance = 0;
  let peak = 0;
  let maxDrawdown = 0;
  for (let i = 0; i < n; i++) {
    const acc = monthAcc.get(monthKey[i])!;
    balance += mix[i] - acc.sum / acc.n;
    if (balance > peak) peak = balance;
    if (peak - balance > maxDrawdown) maxDrawdown = peak - balance;
  }

  return {
    belowPct: (below / n) * 100,
    maxStreakHours: maxStreak,
    hourlyCv,
    batteryKwhPerKw: maxDrawdown,
    batteryHours: mean > 0 ? maxDrawdown / mean : Infinity,
  };
}