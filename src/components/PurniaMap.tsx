import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, ExternalLink, MapPin, Navigation } from 'lucide-react';
import { PURNIA_CENTER } from '../lib/purnia';
import { Shop } from '../types';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
}

interface RoutePolylineHandle {
  setOptions: (opts: { strokeColor: string; strokeWeight: number; strokeOpacity: number }) => void;
  setMap: (map: unknown) => void;
  getMap: () => unknown;
}

interface RouteComputeResult {
  routes?: Array<{
    distanceMeters?: number;
    durationMillis?: number;
    viewport?: unknown;
    createPolylines: () => RoutePolylineHandle[];
  }>;
}

interface RouteOverlayProps {
  origin: { lat: number; lng: number } | null;
  destination: { lat: number; lng: number } | null;
  onSummary?: (summary: RouteSummary) => void;
}

// Modern Routes API overlay using useMapsLibrary('routes') and createPolylines()
const RouteOverlay: React.FC<RouteOverlayProps> = ({ origin, destination, onSummary }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes') as unknown as {
    Route: {
      computeRoutes: (req: {
        origin: { lat: number; lng: number };
        destination: { lat: number; lng: number };
        travelMode: string;
        fields: string[];
      }) => Promise<RouteComputeResult>;
    };
  } | null;
  const polylinesRef = useRef<RoutePolylineHandle[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: Promise<RouteComputeResult> } | null>(null);
  const onSummaryRef = useRef(onSummary);

  useEffect(() => {
    onSummaryRef.current = onSummary;
  });

  const originKey = origin ? `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}` : '';
  const destinationKey = destination
    ? `${destination.lat.toFixed(5)},${destination.lng.toFixed(5)}`
    : '';

  useEffect(() => {
    if (!originKey || !destinationKey || !routesLib || !map) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      return;
    }

    const requestKey = `${originKey}->${destinationKey}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: Promise<RouteComputeResult>;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      const [oLat, oLng] = originKey.split(',').map(Number);
      const [dLat, dLng] = destinationKey.split(',').map(Number);

      activePromise = routesLib.Route.computeRoutes({
        origin: { lat: oLat, lng: oLng },
        destination: { lat: dLat, lng: dLng },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      });
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }: RouteComputeResult) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        const primary = routes?.[0];
        if (!primary) return;

        const lines = primary.createPolylines();
        lines.forEach((line: RoutePolylineHandle) => {
          line.setOptions({
            strokeColor: '#0E7C47',
            strokeWeight: 5,
            strokeOpacity: 0.92,
          });
          line.setMap(map);
        });
        polylinesRef.current = lines;

        if (primary.viewport) {
          (map as unknown as { fitBounds: (bounds: unknown, padding?: number) => void }).fitBounds(
            primary.viewport,
            48
          );
        }

        onSummaryRef.current?.({
          distanceMeters: primary.distanceMeters ?? 0,
          durationMillis: primary.durationMillis ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        const msg = String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.warn('Route calculation unavailable:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destinationKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
};

interface PurniaMapProps {
  shops?: Shop[];
  pickup?: { lat: number; lng: number; label: string } | null;
  customer?: { lat: number; lng: number; label: string } | null;
  rider?: { lat: number; lng: number; label: string } | null;
  showRoute?: boolean;
  heightClass?: string;
}

export const PurniaMap: React.FC<PurniaMapProps> = ({
  shops = [],
  pickup = null,
  customer = null,
  rider = null,
  showRoute = false,
  heightClass = 'h-[360px] md:h-[420px]',
}) => {
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);

  const navOrigin = pickup ? `${pickup.lat},${pickup.lng}` : `${PURNIA_CENTER.lat},${PURNIA_CENTER.lng}`;
  const navDest = customer ? `${customer.lat},${customer.lng}` : '';
  const externalNavUrl = navDest
    ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(navOrigin)}&destination=${encodeURIComponent(navDest)}&travelmode=driving`
    : `https://www.google.com/maps/search/?api=1&query=${PURNIA_CENTER.lat},${PURNIA_CENTER.lng}`;

  if (!MAPS_API_KEY) {
    return (
      <div className={`${heightClass} w-full rounded-2xl bg-[#EFE6DA] border border-[#DDD0C0] flex flex-col items-center justify-center p-6 text-center`}>
        <MapPin className="w-8 h-8 text-[#6B1228] mb-2" />
        <p className="font-semibold text-sm text-[#1F1215]">Purnia Live Map unavailable</p>
        <p className="text-xs text-[#6B5A5E] mt-1 max-w-sm">
          Connect your Google Maps API key to render live Purnia routes, shop markers, and delivery ETAs.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-[#E0D4C6] bg-[#EDE4D8]`}>
        <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN">
          <GoogleMap
            defaultCenter={pickup || customer || PURNIA_CENTER}
            defaultZoom={14}
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            className="w-full h-full"
          >
            {shops.map((shop) => (
              <AdvancedMarker
                key={shop.id}
                position={{ lat: shop.lat, lng: shop.lng }}
                title={shop.shopName}
                onClick={() => setSelectedShop(shop)}
              >
                <Pin background="#3B0A18" glyphColor="#FAF6F0" borderColor="#D9A441" />
              </AdvancedMarker>
            ))}

            {selectedShop && (
              <InfoWindow
                position={{ lat: selectedShop.lat, lng: selectedShop.lng }}
                onCloseClick={() => setSelectedShop(null)}
              >
                <div className="p-1 max-w-[200px] text-[#1F1215]">
                  <p className="font-bold text-sm leading-tight">{selectedShop.shopName}</p>
                  <p className="text-xs text-[#5C494E] mt-0.5">{selectedShop.locality}, Purnia</p>
                  <p className="text-[11px] font-semibold text-[#0E7C47] mt-1">
                    {selectedShop.isOpen ? 'Open now' : 'Currently closed'} · {selectedShop.avgPrepMins} min prep
                  </p>
                </div>
              </InfoWindow>
            )}

            {pickup && (
              <AdvancedMarker position={{ lat: pickup.lat, lng: pickup.lng }} title={pickup.label}>
                <Pin background="#6B1228" glyphColor="#FFFFFF" borderColor="#FAF6F0" />
              </AdvancedMarker>
            )}

            {customer && (
              <AdvancedMarker position={{ lat: customer.lat, lng: customer.lng }} title={customer.label}>
                <Pin background="#0E7C47" glyphColor="#FFFFFF" borderColor="#FAF6F0" />
              </AdvancedMarker>
            )}

            {rider && (
              <AdvancedMarker position={{ lat: rider.lat, lng: rider.lng }} title={rider.label}>
                <Pin background="#D9A441" glyphColor="#24060E" borderColor="#FFFFFF" />
              </AdvancedMarker>
            )}

            {showRoute && pickup && customer && (
              <RouteOverlay
                origin={pickup}
                destination={customer}
                onSummary={setRouteSummary}
              />
            )}
          </GoogleMap>
        </APIProvider>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl px-4 py-3 border border-[#EAE0D5]">
        <div className="flex items-center gap-3 text-xs text-[#4F3E42]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F1215]">
            <Compass className="w-4 h-4 text-[#0E7C47]" />
            {routeSummary
              ? `${(routeSummary.distanceMeters / 1000).toFixed(2)} km · ${Math.max(
                  4,
                  Math.ceil(routeSummary.durationMillis / 60000)
                )} mins live ETA`
              : 'Purnia, Bihar · 25.7771° N, 87.4753° E'}
          </span>
        </div>
        <a
          href={externalNavUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0E7C47] hover:bg-[#095B33] text-white text-xs font-bold transition whitespace-nowrap"
        >
          <Navigation className="w-3.5 h-3.5" />
          Open Navigation
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
};
