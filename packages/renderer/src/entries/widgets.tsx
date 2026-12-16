import { Text as RNText, View as RNView } from 'react-native';
import {
  AudioComponent,
  ChartComponent,
  MapViewComponent,
  VideoComponent,
  WebViewComponent,
} from '@dhoop/schema';
import { defineRenderer } from '../define';

interface ChartDatum {
  label: string;
  value: number;
}

function parseChartData(raw: string): ChartDatum[] {
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [labelPart, valuePart] = part.split(':');
      const value = Number(valuePart);
      return {
        label: (labelPart ?? '').trim() || 'Item',
        value: Number.isFinite(value) && value >= 0 ? value : 0,
      };
    });
}

export const mapViewRenderer = defineRenderer(MapViewComponent, ({ props, style }) => {
  const lat = props.latitude.toFixed(4);
  const lon = props.longitude.toFixed(4);
  return (
    <RNView
      style={[
        {
          backgroundColor: '#e0f2fe',
          borderRadius: 12,
          borderWidth: 1,
          borderColor: '#bae6fd',
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
          gap: 6,
        },
        style,
      ]}
    >
      <RNText style={{ fontSize: 24 }}>📍</RNText>
      <RNText style={{ fontSize: 14, fontWeight: '600', color: '#0c4a6e' }}>
        {props.markerTitle || 'Map Location'}
      </RNText>
      <RNText style={{ fontSize: 12, color: '#0369a1' }}>
        {`${lat}, ${lon} · Zoom ${props.zoom ?? 12}`}
      </RNText>
      {props.showsUserLocation ? (
        <RNText style={{ fontSize: 11, color: '#0284c7' }}>User location enabled</RNText>
      ) : null}
    </RNView>
  );
});

export const chartRenderer = defineRenderer(ChartComponent, ({ props, style }) => {
  const items = parseChartData(props.data);
  const max = Math.max(1, ...items.map((d) => d.value));
  const accent = props.color || '#4f46e5';

  return (
    <RNView style={[{ gap: 10 }, style]}>
      {props.title ? (
        <RNText style={{ fontSize: 15, fontWeight: '600', color: '#0f172a' }}>{props.title}</RNText>
      ) : null}

      {props.chartType === 'pie' ? (
        <RNView style={{ gap: 6 }}>
          {items.map((item, idx) => {
            const total = Math.max(1, items.reduce((s, d) => s + d.value, 0));
            const pct = Math.round((item.value / total) * 100);
            return (
              <RNView
                key={`${item.label}-${idx}`}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <RNText style={{ fontSize: 12, color: '#334155' }}>{item.label}</RNText>
                <RNText style={{ fontSize: 12, fontWeight: '600', color: accent }}>
                  {props.showValues ? `${item.value} (${pct}%)` : `${pct}%`}
                </RNText>
              </RNView>
            );
          })}
        </RNView>
      ) : (
        <RNView style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8 }}>
          {items.map((item, idx) => {
            const barHeight = Math.max(8, Math.round((item.value / max) * 84));
            return (
              <RNView
                key={`${item.label}-${idx}`}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}
              >
                {props.showValues ? (
                  <RNText style={{ fontSize: 10, color: '#64748b' }}>{String(item.value)}</RNText>
                ) : null}
                <RNView
                  style={{
                    width: props.chartType === 'line' ? 10 : '100%',
                    height: barHeight,
                    backgroundColor: accent,
                    borderRadius: 6,
                  }}
                />
                <RNText style={{ fontSize: 11, color: '#475569' }} numberOfLines={1}>
                  {item.label}
                </RNText>
              </RNView>
            );
          })}
        </RNView>
      )}
    </RNView>
  );
});

export const videoRenderer = defineRenderer(VideoComponent, ({ props, style }) => (
  <RNView style={[{ overflow: 'hidden', justifyContent: 'center', alignItems: 'center' }, style]}>
    {props.uri ? (
      <video
        src={props.uri}
        poster={props.posterUri || undefined}
        controls={props.controls ?? true}
        autoPlay={props.autoplay ?? false}
        loop={props.loop ?? false}
        muted={props.muted ?? false}
        playsInline
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />
    ) : (
      <RNText style={{ color: '#94a3b8', fontSize: 13 }}>No video URL set</RNText>
    )}
  </RNView>
));

export const audioRenderer = defineRenderer(AudioComponent, ({ props, style }) => (
  <RNView style={[{ gap: 8 }, style]}>
    <RNView style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <RNView style={{ gap: 2 }}>
        <RNText style={{ fontSize: 14, fontWeight: '600', color: '#0f172a' }}>
          {props.title || 'Audio Track'}
        </RNText>
        {props.artist ? (
          <RNText style={{ fontSize: 12, color: '#64748b' }}>{props.artist}</RNText>
        ) : null}
      </RNView>
      <RNText style={{ fontSize: 18 }}>🎵</RNText>
    </RNView>
    {props.uri ? (
      <audio
        src={props.uri}
        controls
        autoPlay={props.autoplay ?? false}
        loop={props.loop ?? false}
        style={{ width: '100%', height: 36 }}
      />
    ) : (
      <RNText style={{ color: '#94a3b8', fontSize: 12 }}>No audio URL set</RNText>
    )}
  </RNView>
));

export const webViewRenderer = defineRenderer(WebViewComponent, ({ props, style }) => (
  <RNView style={[{ overflow: 'hidden' }, style]}>
    <RNView
      style={{
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: '#f1f5f9',
        borderBottomWidth: 1,
        borderColor: '#e2e8f0',
      }}
    >
      <RNText style={{ fontSize: 12, fontWeight: '600', color: '#334155' }} numberOfLines={1}>
        {props.title || props.uri}
      </RNText>
      <RNText style={{ fontSize: 10, color: '#64748b' }} numberOfLines={1}>
        {props.uri}
      </RNText>
    </RNView>
    {props.uri ? (
      <iframe
        src={props.uri}
        title={props.title || 'WebView'}
        sandbox="allow-scripts allow-same-origin allow-forms"
        style={{ width: '100%', flex: 1, border: 'none', minHeight: 200 }}
      />
    ) : (
      <RNView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <RNText style={{ color: '#94a3b8', fontSize: 13 }}>No URL set</RNText>
      </RNView>
    )}
  </RNView>
));
