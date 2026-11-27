import type { AqiRecordAlert, DailyAqiHistoryPoint, HourlyAqiPoint } from './types';

export interface AqiHistoryAnalysis {
  records: AqiRecordAlert[];
  sevenDayPeak: { aqi: number; dayLabel: string } | null;
  sevenDayLow: { aqi: number; dayLabel: string } | null;
  hasActiveRecordBreak: boolean;
}

export function analyzeAqiHistory(
  currentAqi: number | null,
  currentPm25: number | null,
  hourlyHistory: HourlyAqiPoint[],
  dailyHistory: DailyAqiHistoryPoint[]
): AqiHistoryAnalysis {
  const records: AqiRecordAlert[] = [];

  const pastDays = dailyHistory.filter((d) => !d.isToday);
  const todayEntry = dailyHistory.find((d) => d.isToday);

  const sevenDayPeak =
    dailyHistory.length > 0
      ? dailyHistory.reduce(
          (best, d) => (d.peakAqi > best.aqi ? { aqi: d.peakAqi, dayLabel: d.dayLabel } : best),
          { aqi: dailyHistory[0].peakAqi, dayLabel: dailyHistory[0].dayLabel }
        )
      : null;

  const sevenDayLow =
    dailyHistory.length > 0
      ? dailyHistory.reduce(
          (best, d) => (d.minAqi < best.aqi ? { aqi: d.minAqi, dayLabel: d.dayLabel } : best),
          { aqi: dailyHistory[0].minAqi, dayLabel: dailyHistory[0].dayLabel }
        )
      : null;

  const todayEffectivePeak = Math.max(
    currentAqi ?? 0,
    todayEntry?.peakAqi ?? 0
  );

  if (pastDays.length >= 2 && todayEffectivePeak > 0) {
    const prevMaxDay = pastDays.reduce((best, d) => (d.peakAqi > best.peakAqi ? d : best), pastDays[0]);
    if (todayEffectivePeak > prevMaxDay.peakAqi) {
      const delta = todayEffectivePeak - prevMaxDay.peakAqi;
      records.push({
        id: 'record-7d-peak',
        kind: 'peak_record_broken',
        severity: todayEffectivePeak > 200 ? 'critical' : 'warning',
        title: '7-Day Peak AQI Record Broken',
        detail: `Today reached AQI ${todayEffectivePeak}, surpassing the previous 7-day high of ${prevMaxDay.peakAqi} (${prevMaxDay.dayLabel}) by +${delta} points.`,
        metricLabel: `+${delta} above 7d peak`,
      });
    }

    // Check 7-day cleanest air record
    const prevMinAvgDay = pastDays.reduce((best, d) => (d.avgAqi < best.avgAqi ? d : best), pastDays[0]);
    const todayAvg = todayEntry?.avgAqi ?? currentAqi ?? 999;
    if (todayAvg < prevMinAvgDay.avgAqi && todayAvg <= 150) {
      const drop = prevMinAvgDay.avgAqi - todayAvg;
      records.push({
        id: 'record-7d-cleanest',
        kind: 'cleanest_record_broken',
        severity: 'positive',
        title: '7-Day Cleanest Air Record',
        detail: `Today’s average AQI (${todayAvg}) is cleaner than every day in the past week (previous best: ${prevMinAvgDay.avgAqi} on ${prevMinAvgDay.dayLabel}, −${drop} points).`,
        metricLabel: `−${drop} vs 7d best`,
      });
    }

    // Check 7-day PM2.5 peak record
    const pastPm25Values = pastDays
      .map((d) => ({ pm25: d.peakPm25, dayLabel: d.dayLabel }))
      .filter((x): x is { pm25: number; dayLabel: string } => typeof x.pm25 === 'number');
    const todayPeakPm25 = Math.max(currentPm25 ?? 0, todayEntry?.peakPm25 ?? 0);
    if (pastPm25Values.length >= 2 && todayPeakPm25 > 0) {
      const prevMaxPm25 = pastPm25Values.reduce(
        (best, x) => (x.pm25 > best.pm25 ? x : best),
        pastPm25Values[0]
      );
      if (todayPeakPm25 > prevMaxPm25.pm25 + 1) {
        const diff = Math.round((todayPeakPm25 - prevMaxPm25.pm25) * 10) / 10;
        records.push({
          id: 'record-7d-pm25',
          kind: 'pm25_record_broken',
          severity: todayPeakPm25 > 150 ? 'critical' : 'warning',
          title: '7-Day PM2.5 High Broken',
          detail: `Fine particle concentration hit ${Math.round(todayPeakPm25)} µg/m³, topping the 7-day peak of ${Math.round(prevMaxPm25.pm25)} µg/m³ (${prevMaxPm25.dayLabel}).`,
          metricLabel: `+${Math.round(diff)} µg/m³ peak`,
        });
      }
    }
  }

  // Rapid hourly AQI surge detection across recent hours
  if (hourlyHistory.length >= 4) {
    let maxJump = 0;
    let jumpFrom = '';
    let jumpTo = '';
    for (let i = 0; i < hourlyHistory.length - 2; i++) {
      const a = hourlyHistory[i];
      const b = hourlyHistory[i + 2];
      const jump = b.aqi - a.aqi;
      if (jump > maxJump) {
        maxJump = jump;
        jumpFrom = a.hourLabel;
        jumpTo = b.hourLabel;
      }
    }
    if (maxJump >= 30) {
      records.push({
        id: 'record-hourly-surge',
        kind: 'rapid_surge',
        severity: maxJump >= 60 ? 'critical' : 'warning',
        title: 'Rapid Hourly Pollution Surge',
        detail: `AQI jumped +${maxJump} points between ${jumpFrom} and ${jumpTo}, indicating rapid smog buildup or inversion trapping.`,
        metricLabel: `+${maxJump} AQI surge`,
      });
    }
  }

  // Severe EPA threshold alert if breached
  if (todayEffectivePeak >= 300) {
    records.push({
      id: 'record-hazardous-breach',
      kind: 'threshold_breach',
      severity: 'critical',
      title: 'Hazardous AQI Threshold Breached (300+)',
      detail: `AQI crossed the 300 Hazardous emergency threshold today (peak ${todayEffectivePeak}). Limit all outdoor exposure.`,
      metricLabel: `Peak ${todayEffectivePeak} AQI`,
    });
  } else if (todayEffectivePeak >= 201 && !records.some((r) => r.kind === 'peak_record_broken')) {
    records.push({
      id: 'record-very-unhealthy-breach',
      kind: 'threshold_breach',
      severity: 'warning',
      title: 'Very Unhealthy Threshold Crossed (200+)',
      detail: `AQI exceeded 200 today (peak ${todayEffectivePeak}), entering the Very Unhealthy health alert band.`,
      metricLabel: `Peak ${todayEffectivePeak} AQI`,
    });
  }

  const hasActiveRecordBreak = records.some(
    (r) =>
      r.kind === 'peak_record_broken' ||
      r.kind === 'cleanest_record_broken' ||
      r.kind === 'pm25_record_broken' ||
      r.kind === 'rapid_surge' ||
      r.kind === 'threshold_breach'
  );

  if (records.length === 0) {
    records.push({
      id: 'record-within-range',
      kind: 'within_range',
      severity: 'info',
      title: 'Within 7-Day Historical Range',
      detail:
        sevenDayPeak && sevenDayLow
          ? `No 7-day pollution record broken today. Past 7-day range: peak ${sevenDayPeak.aqi} (${sevenDayPeak.dayLabel}) to low ${sevenDayLow.aqi} (${sevenDayLow.dayLabel}).`
          : 'Load a live city forecast to track 7-day AQI peaks, hourly history, and record breaks.',
      metricLabel: sevenDayPeak ? `7d Peak ${sevenDayPeak.aqi}` : 'Monitoring',
    });
  }

  return {
    records,
    sevenDayPeak,
    sevenDayLow,
    hasActiveRecordBreak,
  };
}
