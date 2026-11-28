import type { PollutantsAndPollen } from './types';

export type RiskLevel = 'low' | 'moderate' | 'elevated' | 'high' | 'unavailable';

export interface PollutantCardSummary {
  id: 'ozone' | 'no2' | 'so2' | 'uv' | 'pollen';
  label: string;
  shortName: string;
  valueLabel: string;
  level: RiskLevel;
  levelLabel: string;
  guidance: string;
}

export function classifyOzone(ugM3: number | null): PollutantCardSummary {
  if (ugM3 === null || !Number.isFinite(ugM3)) {
    return {
      id: 'ozone',
      label: 'Ground-Level Ozone',
      shortName: 'O₃',
      valueLabel: 'Unavailable',
      level: 'unavailable',
      levelLabel: 'No reading',
      guidance: 'Live ozone telemetry is unavailable for this location.',
    };
  }
  const v = Math.round(ugM3);
  if (v <= 80) {
    return {
      id: 'ozone',
      label: 'Ground-Level Ozone',
      shortName: 'O₃',
      valueLabel: `${v} µg/m³`,
      level: 'low',
      levelLabel: 'Low',
      guidance: 'Ozone is low; comfortable for outdoor breathing and daytime exercise.',
    };
  }
  if (v <= 120) {
    return {
      id: 'ozone',
      label: 'Ground-Level Ozone',
      shortName: 'O₃',
      valueLabel: `${v} µg/m³`,
      level: 'moderate',
      levelLabel: 'Moderate',
      guidance: 'Mild afternoon ozone buildup. Sensitive lungs should pace intense midday runs.',
    };
  }
  if (v <= 160) {
    return {
      id: 'ozone',
      label: 'Ground-Level Ozone',
      shortName: 'O₃',
      valueLabel: `${v} µg/m³`,
      level: 'elevated',
      levelLabel: 'Elevated',
      guidance: 'Afternoon ozone can irritate airways—shift cardio indoors or to early morning.',
    };
  }
  return {
    id: 'ozone',
    label: 'Ground-Level Ozone',
    shortName: 'O₃',
    valueLabel: `${v} µg/m³`,
    level: 'high',
    levelLabel: 'High',
    guidance: 'High ozone alert. Keep asthmatic children & older adults indoors during peak sun.',
  };
}

export function classifyNo2(ugM3: number | null): PollutantCardSummary {
  if (ugM3 === null || !Number.isFinite(ugM3)) {
    return {
      id: 'no2',
      label: 'Nitrogen Dioxide',
      shortName: 'NO₂',
      valueLabel: 'Unavailable',
      level: 'unavailable',
      levelLabel: 'No reading',
      guidance: 'Traffic-exhaust NO₂ data is unavailable right now.',
    };
  }
  const v = Math.round(ugM3);
  if (v <= 40) {
    return {
      id: 'no2',
      label: 'Nitrogen Dioxide',
      shortName: 'NO₂',
      valueLabel: `${v} µg/m³`,
      level: 'low',
      levelLabel: 'Low',
      guidance: 'Roadside traffic emissions are low across the city.',
    };
  }
  if (v <= 90) {
    return {
      id: 'no2',
      label: 'Nitrogen Dioxide',
      shortName: 'NO₂',
      valueLabel: `${v} µg/m³`,
      level: 'moderate',
      levelLabel: 'Moderate',
      guidance: 'Moderate commuter exhaust. Prefer side streets one block away from main arterials.',
    };
  }
  return {
    id: 'no2',
    label: 'Nitrogen Dioxide',
    shortName: 'NO₂',
    valueLabel: `${v} µg/m³`,
    level: v <= 150 ? 'elevated' : 'high',
    levelLabel: v <= 150 ? 'Elevated' : 'High',
    guidance: 'Heavy traffic-exhaust NO₂. Close street-facing windows and avoid idling curbs.',
  };
}

export function classifySo2(ugM3: number | null): PollutantCardSummary {
  if (ugM3 === null || !Number.isFinite(ugM3)) {
    return {
      id: 'so2',
      label: 'Sulfur Dioxide',
      shortName: 'SO₂',
      valueLabel: 'Unavailable',
      level: 'unavailable',
      levelLabel: 'No reading',
      guidance: 'Industrial SO₂ telemetry is unavailable right now.',
    };
  }
  const v = Math.round(ugM3);
  const level: RiskLevel = v <= 40 ? 'low' : v <= 100 ? 'moderate' : v <= 200 ? 'elevated' : 'high';
  return {
    id: 'so2',
    label: 'Sulfur Dioxide',
    shortName: 'SO₂',
    valueLabel: `${v} µg/m³`,
    level,
    levelLabel: level === 'low' ? 'Low' : level === 'moderate' ? 'Moderate' : level === 'elevated' ? 'Elevated' : 'High',
    guidance:
      level === 'low'
        ? 'Minimal sulfur-compound irritation risk.'
        : 'Elevated sulfur dioxide can trigger rapid bronchospasm in asthma; keep rescue inhalers handy.',
  };
}

export function classifyUvIndex(uv: number | null, uvMax: number | null): PollutantCardSummary {
  const effective = uv ?? uvMax;
  if (effective === null || !Number.isFinite(effective)) {
    return {
      id: 'uv',
      label: 'UV Index',
      shortName: 'UV',
      valueLabel: 'Unavailable',
      level: 'unavailable',
      levelLabel: 'No reading',
      guidance: 'Live UV index is unavailable right now.',
    };
  }
  const rounded = Math.round(effective * 10) / 10;
  if (rounded < 3) {
    return {
      id: 'uv',
      label: 'UV Index',
      shortName: 'UV',
      valueLabel: `${rounded}`,
      level: 'low',
      levelLabel: 'Low',
      guidance: 'Low solar UV intensity. Minimal sun-burn risk during outdoor windows.',
    };
  }
  if (rounded < 6) {
    return {
      id: 'uv',
      label: 'UV Index',
      shortName: 'UV',
      valueLabel: `${rounded}`,
      level: 'moderate',
      levelLabel: 'Moderate',
      guidance: 'Wear SPF 30+ sunscreen and sunglasses during midday clean-air walks.',
    };
  }
  if (rounded < 8) {
    return {
      id: 'uv',
      label: 'UV Index',
      shortName: 'UV',
      valueLabel: `${rounded}`,
      level: 'elevated',
      levelLabel: 'High UV',
      guidance: 'Strong UV accelerates afternoon ozone formation—seek shaded parks and apply SPF.',
    };
  }
  return {
    id: 'uv',
    label: 'UV Index',
    shortName: 'UV',
    valueLabel: `${rounded}`,
    level: 'high',
    levelLabel: rounded >= 11 ? 'Extreme UV' : 'Very High UV',
    guidance: 'Avoid direct sun 11 AM–3 PM; high UV intensifies both heat stress and photochemical smog.',
  };
}

export function classifyPollen(pollutants?: PollutantsAndPollen): PollutantCardSummary {
  const pollen = pollutants?.pollen;
  if (!pollen || !pollen.available) {
    return {
      id: 'pollen',
      label: 'Allergen Pollen',
      shortName: 'Pollen',
      valueLabel: 'Regional N/A',
      level: 'unavailable',
      levelLabel: 'Not covered',
      guidance:
        'Open-Meteo pollen stations primarily cover Europe. Rely on PM10 & allergy symptom logs here.',
    };
  }

  const pairs: Array<[string, number]> = [
    ['Grass', pollen.grass ?? 0],
    ['Birch', pollen.birch ?? 0],
    ['Alder', pollen.alder ?? 0],
    ['Mugwort', pollen.mugwort ?? 0],
    ['Olive', pollen.olive ?? 0],
    ['Ragweed', pollen.ragweed ?? 0],
  ].filter(([, val]) => Number.isFinite(val)) as Array<[string, number]>;

  pairs.sort((a, b) => b[1] - a[1]);
  const [dominantName, dominantVal] = pairs[0] ?? ['Pollen', 0];
  const rounded = Math.round(dominantVal);

  if (rounded < 15) {
    return {
      id: 'pollen',
      label: 'Allergen Pollen',
      shortName: 'Pollen',
      valueLabel: `${rounded} gr/m³`,
      level: 'low',
      levelLabel: 'Low',
      guidance: `Low pollen count (${dominantName.toLowerCase()} dominant). Low seasonal allergy trigger.`,
    };
  }
  if (rounded < 50) {
    return {
      id: 'pollen',
      label: 'Allergen Pollen',
      shortName: 'Pollen',
      valueLabel: `${rounded} gr/m³`,
      level: 'moderate',
      levelLabel: `Moderate · ${dominantName}`,
      guidance: `Moderate ${dominantName.toLowerCase()} pollen. Shower and change outer layers after walks.`,
    };
  }
  return {
    id: 'pollen',
    label: 'Allergen Pollen',
    shortName: 'Pollen',
    valueLabel: `${rounded} gr/m³`,
    level: rounded < 120 ? 'elevated' : 'high',
    levelLabel: `${rounded < 120 ? 'Elevated' : 'High'} · ${dominantName}`,
    guidance: `High ${dominantName.toLowerCase()} pollen can compound urban particulate irritation; keep bedroom windows closed.`,
  };
}

export function buildMultiPollutantSummary(pollutants?: PollutantsAndPollen): PollutantCardSummary[] {
  return [
    classifyOzone(pollutants?.ozoneUgM3 ?? null),
    classifyNo2(pollutants?.no2UgM3 ?? null),
    classifySo2(pollutants?.so2UgM3 ?? null),
    classifyUvIndex(pollutants?.uvIndex ?? null, pollutants?.uvIndexMax ?? null),
    classifyPollen(pollutants),
  ];
}
