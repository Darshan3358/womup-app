import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  Path,
  Circle,
  Line as SvgLine,
  G,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
} from 'react-native-svg';

export const FINTECH_CHART_THEME = {
  primary: '#6425E8',
  secondary: '#9B6BFF',
  accent: '#EC268F',
  background: '#FFFFFF',
  grid: '#F0E8FA',
  navy: '#071B52',
  muted: '#64748B',
};

export interface FintechSeries {
  name: string;
  color: string;
  values: number[];
  fill?: boolean;
}

const formatCompactCurrency = (v: number): string => {
  if (!Number.isFinite(v) || v === 0) return '₹0';
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(1)}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1)}K`;
  return `${sign}₹${Math.round(abs)}`;
};

const formatCompactCount = (v: number): string => {
  if (!Number.isFinite(v) || v === 0) return '0';
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs >= 100000) return `${sign}${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}${(abs / 1000).toFixed(1)}K`;
  return `${sign}${Math.round(abs)}`;
};

const buildSmoothCurvePath = (
  pts: { x: number; y: number }[],
  minY: number,
  maxY: number,
): string => {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const dx = (p1.x - p0.x) * 0.42;
    const cp1y = Math.max(minY, Math.min(maxY, p0.y));
    const cp2y = Math.max(minY, Math.min(maxY, p1.y));
    d += ` C ${p0.x + dx} ${cp1y}, ${p1.x - dx} ${cp2y}, ${p1.x} ${p1.y}`;
  }
  return d;
};

interface FintechLineChartProps {
  seriesList: FintechSeries[];
  labels: string[];
  tooltipFormatter: (idx: number) => string[];
  isCurrency?: boolean;
  halfWidthOnDesktop?: boolean;
  activeIdx?: number | null;
  onSelectIdx?: (i: number) => void;
}

export const FintechLineChart: React.FC<FintechLineChartProps> = ({
  seriesList,
  labels,
  tooltipFormatter,
  isCurrency = true,
  halfWidthOnDesktop = false,
  activeIdx: controlledIdx,
  onSelectIdx: controlledOnSelect,
}) => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;
  const [internalIdx, setInternalIdx] = useState<number | null>(null);

  const activeIdx = controlledIdx !== undefined ? controlledIdx : internalIdx;
  const handleSelect = (i: number) => {
    if (controlledOnSelect) {
      controlledOnSelect(i);
    } else {
      setInternalIdx(i);
    }
  };

  const yAxisW = 54;
  const availW = isWide
    ? halfWidthOnDesktop
      ? Math.max(320, Math.floor((width - 140) / 2) - yAxisW)
      : Math.max(580, width - 110 - yAxisW)
    : Math.max(300, labels.length * (labels.length > 15 ? 28 : 52));
  const chartW = availW;
  const chartH = 240;
  const padL = 14;
  const padR = 14;
  const padT = 22;
  const padB = 18;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const rawMax = Math.max(0, ...seriesList.flatMap((s) => s.values));
  const maxVal = rawMax > 0 ? rawMax * 1.1 : 100;

  const getX = (i: number) =>
    labels.length <= 1 ? padL + innerW / 2 : padL + (i / (labels.length - 1)) * innerW;
  const getY = (v: number) => padT + innerH - (Math.max(0, v) / maxVal) * innerH;
  const baselineY = padT + innerH;

  const seriesHighlights = seriesList.map((s) => {
    let peakIdx = -1;
    let peakVal = 0;
    let minIdx = -1;
    let minVal = Infinity;
    s.values.forEach((v, idx) => {
      if (v > peakVal) {
        peakVal = v;
        peakIdx = idx;
      }
      if (v < minVal) {
        minVal = v;
        minIdx = idx;
      }
    });
    return {
      peakIdx: peakVal > 0 ? peakIdx : -1,
      minIdx: s.fill && s.values.length > 2 && minIdx !== peakIdx && peakVal > 0 ? minIdx : -1,
    };
  });

  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((r) =>
    isCurrency ? formatCompactCurrency(maxVal * r) : formatCompactCount(maxVal * r),
  );

  return (
    <View style={{ width: '100%', backgroundColor: FINTECH_CHART_THEME.background }}>
      {activeIdx !== null && labels[activeIdx] ? (
        <View style={styles.navyTooltip}>
          <Text style={styles.navyTooltipTitle}>{labels[activeIdx]}</Text>
          {tooltipFormatter(activeIdx).map((line, i) => (
            <View key={i} style={styles.tooltipLineRow}>
              <View
                style={[
                  styles.tooltipDot,
                  { backgroundColor: seriesList[i]?.color || FINTECH_CHART_THEME.accent },
                ]}
              />
              <Text style={styles.navyTooltipText}>{line}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', width: '100%', alignItems: 'flex-start' }}>
        <View
          style={{
            width: yAxisW,
            height: chartH,
            paddingTop: padT - 6,
            paddingBottom: padB - 6,
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            paddingRight: 8,
          }}
        >
          {yTicks.map((tick, idx) => (
            <Text key={idx} style={styles.yAxisTick}>
              {tick}
            </Text>
          ))}
        </View>

        <ScrollView
          horizontal={!isWide}
          showsHorizontalScrollIndicator={false}
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          <View style={{ width: chartW, position: 'relative' }}>
            <Svg width={chartW} height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
              <Defs>
                {seriesList.map((s, si) => {
                  const gradId = `fintechGrad_${si}_${s.color.replace('#', '')}`;
                  return (
                    <SvgLinearGradient key={gradId} id={gradId} x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0%" stopColor={s.color} stopOpacity={0.32} />
                      <Stop offset="65%" stopColor={s.color} stopOpacity={0.1} />
                      <Stop offset="100%" stopColor={s.color} stopOpacity={0.0} />
                    </SvgLinearGradient>
                  );
                })}
              </Defs>

              {[0, 0.25, 0.5, 0.75, 1].map((r, i) => {
                const y = padT + innerH * r;
                return (
                  <SvgLine
                    key={i}
                    x1={padL}
                    y1={y}
                    x2={chartW - padR}
                    y2={y}
                    stroke={FINTECH_CHART_THEME.grid}
                    strokeDasharray={i === 4 ? undefined : '4,4'}
                    strokeWidth={1}
                  />
                );
              })}

              {activeIdx !== null && labels[activeIdx] ? (
                <SvgLine
                  x1={getX(activeIdx)}
                  y1={padT}
                  x2={getX(activeIdx)}
                  y2={baselineY}
                  stroke={FINTECH_CHART_THEME.primary}
                  strokeOpacity={0.35}
                  strokeDasharray="4,4"
                  strokeWidth={1.5}
                />
              ) : null}

              {seriesList.map((s, si) => {
                if (labels.length === 0) return null;
                const pts = s.values.map((v, i) => ({ x: getX(i), y: getY(v) }));
                const dPath = buildSmoothCurvePath(pts, padT, baselineY);
                const areaPath =
                  labels.length > 1
                    ? `${dPath} L ${pts[pts.length - 1].x} ${baselineY} L ${pts[0].x} ${baselineY} Z`
                    : '';
                const gradId = `fintechGrad_${si}_${s.color.replace('#', '')}`;
                const { peakIdx, minIdx } = seriesHighlights[si];

                return (
                  <G key={s.name}>
                    {areaPath ? (
                      <Path
                        d={areaPath}
                        fill={`url(#${gradId})`}
                        fillOpacity={s.fill ? 1 : 0.45}
                      />
                    ) : null}
                    <Path
                      d={dPath}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={2.75}
                      strokeLinecap="round"
                    />
                    {pts.map((pt, i) => {
                      const isPeak = i === peakIdx;
                      const isMin = i === minIdx;
                      const isActive = activeIdx === i;
                      return (
                        <G key={i}>
                          {isPeak || isActive ? (
                            <>
                              <Circle
                                cx={pt.x}
                                cy={pt.y}
                                r={isActive ? 11 : 10}
                                fill={s.color}
                                fillOpacity={0.16}
                              />
                              <Circle
                                cx={pt.x}
                                cy={pt.y}
                                r={isActive ? 7.5 : 6.5}
                                fill={s.color}
                                fillOpacity={0.28}
                              />
                            </>
                          ) : null}
                          {isMin && !isActive ? (
                            <Circle
                              cx={pt.x}
                              cy={pt.y}
                              r={6.5}
                              fill={FINTECH_CHART_THEME.secondary}
                              fillOpacity={0.2}
                            />
                          ) : null}
                          <Circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isActive ? 5 : isPeak ? 4.5 : 3.2}
                            fill={isActive || isPeak ? '#FFFFFF' : s.color}
                            stroke={isActive || isPeak ? s.color : '#FFFFFF'}
                            strokeWidth={isActive || isPeak ? 2.5 : 1.5}
                          />
                        </G>
                      );
                    })}
                  </G>
                );
              })}
            </Svg>

            {/* Interactive Hover & Tap Columns Overlay */}
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: padL,
                right: padR,
                height: chartH,
                flexDirection: 'row',
              }}
            >
              {labels.map((_, i) => (
                <TouchableOpacity
                  key={i}
                  activeOpacity={1}
                  style={{ flex: 1, height: '100%' }}
                  onPress={() => handleSelect(i)}
                  {...({ onMouseEnter: () => handleSelect(i) } as any)}
                />
              ))}
            </View>

            {/* X-Axis Labels */}
            <View style={{ flexDirection: 'row', width: chartW, paddingHorizontal: 4 }}>
              {labels.map((lbl, i) => (
                <TouchableOpacity
                  key={i}
                  style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}
                  onPress={() => handleSelect(i)}
                  {...({ onMouseEnter: () => handleSelect(i) } as any)}
                >
                  <Text
                    style={[
                      styles.xAxisTick,
                      activeIdx === i && { color: FINTECH_CHART_THEME.primary, fontWeight: '800' },
                    ]}
                  >
                    {lbl}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
};

interface FintechGroupedBarChartProps {
  items: { label: string; values: number[] }[];
  seriesMeta: { name: string; color: string }[];
  tooltipFormatter: (idx: number) => string[];
  isCurrency?: boolean;
}

export const FintechGroupedBarChart: React.FC<FintechGroupedBarChartProps> = ({
  items,
  seriesMeta,
  tooltipFormatter,
  isCurrency = false,
}) => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const rawMax = Math.max(1, ...items.flatMap((it) => it.values));
  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((r) =>
    isCurrency ? formatCompactCurrency(rawMax * r) : formatCompactCount(rawMax * r),
  );

  return (
    <View style={{ width: '100%', backgroundColor: FINTECH_CHART_THEME.background }}>
      {activeIdx !== null && items[activeIdx] ? (
        <View style={styles.navyTooltip}>
          <Text style={styles.navyTooltipTitle}>{items[activeIdx].label}</Text>
          {tooltipFormatter(activeIdx).map((line, i) => (
            <View key={i} style={styles.tooltipLineRow}>
              <View
                style={[
                  styles.tooltipDot,
                  { backgroundColor: seriesMeta[i]?.color || FINTECH_CHART_THEME.accent },
                ]}
              />
              <Text style={styles.navyTooltipText}>{line}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', width: '100%', alignItems: 'flex-start' }}>
        <View
          style={{
            width: 54,
            height: 210,
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            paddingRight: 8,
            paddingBottom: 24,
          }}
        >
          {yTicks.map((tick, idx) => (
            <Text key={idx} style={styles.yAxisTick}>
              {tick}
            </Text>
          ))}
        </View>

        <ScrollView
          horizontal={!isWide}
          showsHorizontalScrollIndicator={false}
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, width: '100%' }}
        >
          <View style={[styles.barChartRow, { width: '100%' }]}>
            {items.map((m, idx) => {
              const isActive = activeIdx === idx;
              return (
                <TouchableOpacity
                  key={m.label}
                  activeOpacity={0.85}
                  style={[styles.barGroup, isActive && styles.barGroupActive]}
                  onPress={() => setActiveIdx(idx)}
                  {...({ onMouseEnter: () => setActiveIdx(idx) } as any)}
                >
                  <View style={styles.barPair}>
                    {m.values.map((v, si) => (
                      <View
                        key={si}
                        style={[
                          styles.bar,
                          {
                            height: Math.max(v > 0 ? 5 : 2, (Math.max(0, v) / rawMax) * 165),
                            backgroundColor: seriesMeta[si]?.color || FINTECH_CHART_THEME.primary,
                            opacity: activeIdx !== null && !isActive ? 0.55 : 1,
                          },
                        ]}
                      />
                    ))}
                  </View>
                  <Text
                    style={[
                      styles.xAxisTick,
                      isActive && { color: FINTECH_CHART_THEME.primary, fontWeight: '800' },
                    ]}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  navyTooltip: {
    alignSelf: 'flex-start',
    backgroundColor: FINTECH_CHART_THEME.navy,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 10,
    gap: 4,
    shadowColor: '#071B52',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 5,
  },
  navyTooltipTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  tooltipLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tooltipDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  navyTooltipText: {
    fontSize: 11,
    color: '#E2E8F0',
    fontWeight: '600',
  },
  yAxisTick: {
    fontSize: 10,
    fontWeight: '600',
    color: FINTECH_CHART_THEME.muted,
  },
  xAxisTick: {
    fontSize: 10,
    fontWeight: '600',
    color: FINTECH_CHART_THEME.muted,
    marginTop: 4,
  },
  barChartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 210,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: FINTECH_CHART_THEME.grid,
    gap: 8,
  },
  barGroup: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingVertical: 4,
    borderRadius: 8,
  },
  barGroupActive: {
    backgroundColor: 'rgba(100, 37, 232, 0.07)',
  },
  barPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 170,
  },
  bar: {
    width: 12,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
});
