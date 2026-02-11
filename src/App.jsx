import React, { useState, useRef, useEffect, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Search, Trash2, Download, Plus, MapPin, Palette, Maximize } from 'lucide-react';
import { toPng } from 'html-to-image';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet marker icon issues in React
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

// Custom Controller Component to handle map actions
const MapController = ({ centerOn, fitToMarkers }) => {
    const map = useMap();

    useEffect(() => {
        if (centerOn) {
            map.flyTo(centerOn, 13);
        }
    }, [centerOn, map]);

    useEffect(() => {
        if (fitToMarkers && fitToMarkers.length > 0) {
            const bounds = L.latLngBounds(fitToMarkers.map(m => [m.lat, m.lng]));
            map.fitBounds(bounds, { padding: [50, 50] });
        }
    }, [fitToMarkers, map]);

    return null;
};

const App = () => {
    const [markers, setMarkers] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [centerOn, setCenterOn] = useState([51.505, -0.09]);
    const [fitTrigger, setFitTrigger] = useState(null);
    const [isExporting, setIsExporting] = useState(false);
    const mapRef = useRef(null);
    const exportContainerRef = useRef(null);

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!searchQuery) return;

        try {
            // Check if input looks like coordinates (lat, lng)
            const coordRegex = /^[-+]?([1-8]?\d(\.\d+)?|90(\.0+)?),\s*[-+]?(180(\.0+)?|((1[0-7]\d)|([1-9]?\d))(\.\d+)?)$/;
            const isCoords = coordRegex.test(searchQuery.trim());

            const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`);
            const data = await response.json();

            if (isCoords) {
                const [lat, lng] = searchQuery.split(',').map(s => s.trim());
                const coordResult = {
                    place_id: "manual-" + Date.now(),
                    display_name: `Coordinates: ${lat}, ${lng}`,
                    lat: lat,
                    lon: lng,
                    isManual: true
                };
                setSearchResults([coordResult, ...data]);
            } else {
                setSearchResults(data);
            }
        } catch (error) {
            console.error('Search error:', error);
        }
    };

    const addMarker = (result) => {
        const newMarker = {
            id: Date.now(),
            lat: parseFloat(result.lat),
            lng: parseFloat(result.lon),
            label: result.display_name.split(',')[0],
            color: '#3b82f6' // Default blue
        };
        setMarkers([...markers, newMarker]);
        setCenterOn([newMarker.lat, newMarker.lng]);
        // Optionally keep results for multi-select
        // setSearchResults([]);
        // setSearchQuery('');
    };

    const updateMarkerPosition = (id, newLatLng) => {
        setMarkers(markers.map(m => m.id === id ? { ...m, lat: newLatLng.lat, lng: newLatLng.lng } : m));
    };

    const updateMarkerLabel = (id, label) => {
        setMarkers(markers.map(m => m.id === id ? { ...m, label } : m));
    };

    const updateMarkerColor = (id, color) => {
        setMarkers(markers.map(m => m.id === id ? { ...m, color } : m));
    };

    const deleteMarker = (id) => {
        setMarkers(markers.filter(m => m.id !== id));
    };

    const handleExport = async () => {
        if (markers.length === 0) return;

        setIsExporting(true);
        // 1. Fit bounds to all markers
        setFitTrigger([...markers]);

        // 2. Wait for map to settle and tiles to load
        setTimeout(async () => {
            if (exportContainerRef.current) {
                try {
                    const dataUrl = await toPng(exportContainerRef.current, {
                        cacheBust: true,
                        pixelRatio: 2,
                        width: 1280,
                        height: 720,
                    });
                    const link = document.createElement('a');
                    link.download = `map-slide-${Date.now()}.png`;
                    link.href = dataUrl;
                    link.click();
                } catch (err) {
                    console.error('Export failed:', err);
                } finally {
                    setIsExporting(false);
                    setFitTrigger(null);
                }
            }
        }, 1000);
    };

    return (
        <div className="flex h-screen w-full bg-[#1a1a1b] text-white overflow-hidden">
            {/* Sidebar */}
            <div className="w-80 h-full bg-[#242426] border-r border-[#333] flex flex-col p-4 z-[1000]">
                <h1 className="text-xl font-bold mb-6 flex items-center gap-2 text-blue-400">
                    <MapPin size={24} /> FreeMap Gen
                </h1>

                {/* Search */}
                <form onSubmit={handleSearch} className="relative mb-6">
                    <input
                        type="text"
                        className="w-full bg-[#333] border border-[#444] rounded-lg px-4 py-2 pl-10 focus:outline-none focus:border-blue-500 transition-colors"
                        placeholder="Search location..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    <Search className="absolute left-3 top-2.5 text-gray-500" size={18} />

                    {searchResults.length > 0 && (
                        <div className="absolute top-full left-0 w-full bg-[#333] border border-[#444] rounded-lg mt-1 shadow-xl max-h-60 overflow-y-auto z-50">
                            {searchResults.map((result) => (
                                <button
                                    key={result.place_id}
                                    onClick={() => addMarker(result)}
                                    className={`w-full text-left px-4 py-2 hover:bg-[#444] transition-colors border-b border-[#444] last:border-0 text-sm ${result.isManual ? 'bg-blue-900/20 text-blue-300' : ''}`}
                                >
                                    <div className="flex items-center gap-2">
                                        {result.isManual && <Plus size={14} />}
                                        {result.display_name}
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </form>

                {/* Marker List */}
                <div className="flex-1 overflow-y-auto space-y-4 mb-6">
                    <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-2">Markers ({markers.length})</h2>
                    {markers.length === 0 && (
                        <div className="text-center py-8 text-gray-600 border-2 border-dashed border-[#333] rounded-xl">
                            <Plus className="mx-auto mb-2 opacity-20" size={32} />
                            <p className="text-sm">Search and add markers to start</p>
                        </div>
                    )}
                    {markers.map((marker) => (
                        <div key={marker.id} className="bg-[#2d2d30] border border-[#3d3d40] rounded-xl p-3 shadow-lg">
                            <div className="flex items-center gap-2 mb-2">
                                <input
                                    type="text"
                                    className="bg-[#3d3d40] border-none rounded px-2 py-1 text-sm flex-1 focus:ring-1 focus:ring-blue-500"
                                    value={marker.label}
                                    onChange={(e) => updateMarkerLabel(marker.id, e.target.value)}
                                />
                                <button
                                    onClick={() => deleteMarker(marker.id)}
                                    className="text-gray-500 hover:text-red-500 transition-colors p-1"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-[10px] text-gray-500 font-mono">
                                    <span>{marker.lat.toFixed(4)}, {marker.lng.toFixed(4)}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Palette size={14} className="text-gray-500" />
                                    <input
                                        type="color"
                                        className="w-6 h-6 rounded border-none bg-transparent cursor-pointer"
                                        value={marker.color}
                                        onChange={(e) => updateMarkerColor(marker.id, e.target.value)}
                                    />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={() => setFitTrigger([...markers])}
                        disabled={markers.length === 0}
                        className="flex-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95"
                    >
                        <Maximize size={18} /> Fit All
                    </button>
                    <button
                        onClick={handleExport}
                        disabled={markers.length === 0 || isExporting}
                        className="flex-[2] bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95"
                    >
                        {isExporting ? (
                            <span className="flex items-center gap-2">
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                Generating PNG...
                            </span>
                        ) : (
                            <>
                                <Download size={20} /> Export Slide
                            </>
                        )}
                    </button>
                </div>
                <p className="text-[10px] text-gray-600 mt-4 text-center">
                    1280x720 PNG • OpenStreetMap • Nominatim
                </p>
            </div>

            {/* Map Content */}
            <div className="flex-1 relative bg-black">
                <div
                    ref={exportContainerRef}
                    style={{ width: '1280px', height: '720px', position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%) scale(0.6)', transformOrigin: 'center' }}
                    className="shadow-2xl overflow-hidden"
                >
                    <MapContainer
                        center={centerOn}
                        zoom={13}
                        style={{ height: '100%', width: '100%' }}
                        className="w-full h-full"
                        ref={mapRef}
                        zoomControl={false}
                    >
                        <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            crossOrigin="anonymous"
                        />
                        {markers.map((marker) => (
                            <Marker
                                key={marker.id}
                                position={[marker.lat, marker.lng]}
                                draggable={true}
                                eventHandlers={{
                                    dragend: (e) => {
                                        const marker = e.target;
                                        updateMarkerPosition(marker.id, marker.getLatLng());
                                    },
                                }}
                            >
                                <Tooltip permanent direction="top" className="dark-marker-tooltip">
                                    {marker.label}
                                </Tooltip>
                            </Marker>
                        ))}
                        <MapController centerOn={centerOn} fitToMarkers={fitTrigger} />
                    </MapContainer>
                    {/* Legend/Branding Layer (Optional) */}
                    <div className="absolute bottom-0 left-0 w-full bg-black/50 backdrop-blur-sm px-6 py-2 flex justify-between items-center text-xs text-white z-[1000]">
                        <span>FreeMap Slide Generator</span>
                        <span>{new Date().toLocaleDateString()}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default App;
